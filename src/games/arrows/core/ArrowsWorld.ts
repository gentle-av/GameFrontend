import { ArrowsGenerator } from '../generation/ArrowsGenerator.js';
import { ArrowSegmentAnimator } from '../physics/ArrowSegmentAnimator.js';
import { RayTracer } from '../physics/RayTracer.js';
import { ArrowEntity, FloatingHint, Point, PortalPair } from './Types.js';

export class ArrowsWorld {
  private readonly baseGridSize: number = 20;
  private gridSize: number = 20;
  private generator: ArrowsGenerator;
  private rayTracer: RayTracer;
  private segmentAnimator: ArrowSegmentAnimator;
  private arrows: ArrowEntity[] = [];
  private portals: PortalPair[] = [];
  private level: number = 1;
  private score: number = 0;
  private lives: number = 3;
  private readonly maxLives: number = 3;
  private clearedCount: number = 0;
  private isDead: boolean = false;
  private deathReason: 'LIVES' | 'TIME' | null = null;
  private levelTimeLimitMs: number | null = null;
  private levelTimeLeftMs: number = 0;
  private hints: FloatingHint[] = [];
  private readonly comboWindowMs: number = 1500;
  private comboMultiplier: number = 1;
  private comboExpiresAt: number = 0;
  private timerStarted: boolean = false;

  constructor() {
    this.rayTracer = new RayTracer();
    this.segmentAnimator = new ArrowSegmentAnimator();
    this.generator = new ArrowsGenerator(this.rayTracer);
    this.reset();
  }

  public reset(): void {
    this.level = 1;
    this.score = 0;
    this.lives = this.maxLives;
    this.clearedCount = 0;
    this.isDead = false;
    this.comboMultiplier = 1;
    this.comboExpiresAt = 0;
    this.hints = [];
    this.buildLevel();
  }

  public shiftComboTimer(deltaMs: number): void {
    if (this.comboExpiresAt > 0 && deltaMs > 0) {
      this.comboExpiresAt += deltaMs;
    }
  }

  public getComboInfo(now: number): { multiplier: number; remainingMs: number; windowMs: number } {
    if (this.comboMultiplier <= 1 || now >= this.comboExpiresAt) {
      return { multiplier: 1, remainingMs: 0, windowMs: this.comboWindowMs };
    }
    return {
      multiplier: this.comboMultiplier,
      remainingMs: this.comboExpiresAt - now,
      windowMs: this.comboWindowMs
    };
  }

  private buildLevel(): void {
    this.gridSize = Math.min(24, this.baseGridSize + Math.floor((this.level - 1) / 2));
    this.lives = this.maxLives;
    this.deathReason = null;
    this.timerStarted = false;
    const generated = this.generator.generate(this.gridSize, this.level);
    this.arrows = generated.arrows;
    this.portals = generated.portals;
    if (this.level % 4 === 0) {
      const roundIndex = Math.floor(this.level / 4) - 1;
      const seconds = Math.max(120, 210 - roundIndex * 5);
      this.levelTimeLimitMs = seconds * 1000;
      this.levelTimeLeftMs = this.levelTimeLimitMs;
    } else {
      this.levelTimeLimitMs = null;
      this.levelTimeLeftMs = 0;
    }
  }

  public update(dtMs: number, now: number): { leveledUp: boolean; timedOut: boolean } {
    if (!this.isDead && this.comboMultiplier > 1 && now >= this.comboExpiresAt) {
      this.comboMultiplier = 1;
      this.comboExpiresAt = 0;
    }
    if (!this.isDead && this.levelTimeLimitMs !== null && this.timerStarted) {
      this.levelTimeLeftMs = Math.max(0, this.levelTimeLeftMs - dtMs);
      if (this.levelTimeLeftMs <= 0) {
        this.isDead = true;
        this.deathReason = 'TIME';
        const mid = Math.floor(this.gridSize / 2);
        this.addHint(mid, mid, 'ВРЕМЯ ВЫШЛО!', '#fb4934', now);
        return { leveledUp: false, timedOut: true };
      }
    }
    let levelCompleted = false;
    const escapeSpeed = 30;
    const slideSpeed = 24;
    const blockedDurationMs = 340;
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i];
      if (arrow.state === 'ESCAPING') {
        arrow.escapeProgress += (dtMs / 1000) * escapeSpeed;
        if (arrow.escapeProgress >= arrow.escapeDistance) {
          this.arrows.splice(i, 1);
          if (this.arrows.length === 0) {
            levelCompleted = true;
          }
        }
      } else if (arrow.state === 'SLIDING') {
        arrow.slideProgress += (dtMs / 1000) * slideSpeed;
        if (arrow.slideProgress >= arrow.slideDistance) {
          arrow.cells = arrow.slideTargetCells.map(c => ({ ...c }));
          arrow.state = 'IDLE';
          arrow.slideProgress = 0;
          arrow.slideDistance = 0;
          arrow.slideWaypoints = [];
          arrow.slideTargetCells = [];
        }
      } else if (arrow.state === 'BLOCKED') {
        arrow.blockedProgress += dtMs / blockedDurationMs;
        if (arrow.blockedProgress >= 1) {
          arrow.state = 'IDLE';
          arrow.blockedProgress = 0;
          arrow.blockedHitPoint = null;
        }
      }
    }
    this.hints = this.hints.filter(h => now - h.startTime < h.durationMs);
    if (levelCompleted && !this.isDead) {
      this.score += 150 * this.level;
      this.level += 1;
      this.buildLevel();
      const mid = Math.floor(this.gridSize / 2);
      const banner =
        this.levelTimeLimitMs !== null
          ? `УРОВЕНЬ ${this.level} • ${Math.round(this.levelTimeLimitMs / 1000)}С`
          : `УРОВЕНЬ ${this.level}`;
      this.addHint(mid, mid, banner, '#b8bb26', now);
      return { leveledUp: true, timedOut: false };
    }
    return { leveledUp: false, timedOut: false };
  }

  public handleCellClick(
    gridX: number,
    gridY: number,
    now: number
  ): 'ESCAPED' | 'SLID' | 'BLOCKED' | 'NONE' {
    if (this.isDead) {
      return 'NONE';
    }
    const target = this.findArrowAt(gridX, gridY);
    if (!target || target.state !== 'IDLE') {
      return 'NONE';
    }
    if (this.levelTimeLimitMs !== null && !this.timerStarted) {
      this.timerStarted = true;
    }
    if (target.mechanic === 'LOCKED') {
      this.comboMultiplier = 1;
      this.comboExpiresAt = 0;
      const head = target.cells[0];
      const penalty = 15 * this.level;
      this.score = Math.max(0, this.score - penalty);
      this.addHint(head.x, head.y, `-${penalty} • НУЖЕН КЛЮЧ!`, '#fabd2f', now);
      this.triggerBlockedBump(target, 0.35, [], head);
      return 'BLOCKED';
    }
    const rayResult = this.rayTracer.traceLaunchRay(
      target,
      target.headDir,
      this.arrows,
      this.gridSize,
      this.portals
    );
    if (target.mechanic === 'ICE' && !rayResult.clear) {
      return this.handleIceArrowSlide(target, now);
    }
    if (!rayResult.clear) {
      this.comboMultiplier = 1;
      this.comboExpiresAt = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.triggerBlockedBump(
        target,
        rayResult.totalSteps + 0.32,
        rayResult.waypoints,
        rayResult.hitPoint
      );
      this.addHint(
        target.cells[0].x,
        target.cells[0].y,
        this.lives > 0 ? '-1 ♥' : 'КРАХ!',
        '#fb4934',
        now
      );
      if (this.lives <= 0) {
        this.isDead = true;
        this.deathReason = 'LIVES';
      }
      return 'BLOCKED';
    }
    this.launchArrow(target, rayResult.waypoints, rayResult.totalSteps, now, true);
    if (target.mechanic === 'BONUS') {
      this.triggerBonusCascade(target, now);
    }
    return 'ESCAPED';
  }

  private handleIceArrowSlide(arrow: ArrowEntity, now: number): 'SLID' | 'BLOCKED' {
    const slideRay = this.rayTracer.traceIceSlide(
      arrow,
      arrow.headDir,
      this.arrows,
      this.gridSize,
      this.portals
    );
    const head = arrow.cells[0];
    if (slideRay.freeSteps <= 0) {
      this.addHint(head.x, head.y, 'УПЁРЛАСЬ!', '#83a598', now);
      this.triggerBlockedBump(arrow, 0.3, [], head);
      return 'BLOCKED';
    }
    arrow.state = 'SLIDING';
    arrow.slideWaypoints = slideRay.waypoints;
    arrow.slideDistance = slideRay.totalSteps;
    arrow.slideProgress = 0;
    arrow.slideTargetCells = this.segmentAnimator.computeSlideLandingCells(arrow);
    this.addHint(head.x, head.y, `СКОЛЬЖЕНИЕ +${slideRay.freeSteps}`, '#83a598', now);
    return 'SLID';
  }

  public getRenderSegments(arrow: ArrowEntity): Point[][] {
    return this.segmentAnimator.getRenderSegments(arrow);
  }

  public getPortals(): PortalPair[] {
    return this.portals;
  }

  public isTimedLevel(): boolean {
    return this.levelTimeLimitMs !== null;
  }

  public getTimeLeftSeconds(): number {
    return Math.ceil(this.levelTimeLeftMs / 1000);
  }

  public getDeathReason(): 'LIVES' | 'TIME' | null {
    return this.deathReason;
  }

  public getGridSize(): number {
    return this.gridSize;
  }

  public getArrows(): ArrowEntity[] {
    return this.arrows;
  }

  public getLevel(): number {
    return this.level;
  }

  public getScore(): number {
    return this.score;
  }

  public getLives(): number {
    return this.lives;
  }

  public getMaxLives(): number {
    return this.maxLives;
  }

  public getClearedCount(): number {
    return this.clearedCount;
  }

  public isGameOver(): boolean {
    return this.isDead;
  }

  public getHints(): FloatingHint[] {
    return this.hints;
  }

  private launchArrow(
    arrow: ArrowEntity,
    waypoints: Point[],
    totalSteps: number,
    now: number,
    advanceCombo: boolean = false
  ): void {
    if (advanceCombo) {
      if (this.comboExpiresAt > 0 && now < this.comboExpiresAt) {
        this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
      } else {
        this.comboMultiplier = 1;
      }
      this.comboExpiresAt = now + this.comboWindowMs;
    }
    if (arrow.mechanic === 'KEY') {
      this.unlockMatchingArrows(arrow.keyColorId, now);
    }
    arrow.state = 'ESCAPING';
    arrow.escapeDir = arrow.headDir;
    arrow.escapeWaypoints = waypoints;
    arrow.escapeProgress = 0;
    arrow.escapeDistance = totalSteps + arrow.cells.length + 2;
    this.clearedCount += 1;
    const basePoints = (10 + arrow.cells.length * 2) * this.level;
    const gained = basePoints * this.comboMultiplier;
    this.score += gained;
    if (advanceCombo && this.comboMultiplier > 1) {
      const head = arrow.cells[0];
      this.addHint(head.x, head.y, `+${gained} (×${this.comboMultiplier})`, '#fabd2f', now);
    }
  }

  private triggerBonusCascade(bonusArrow: ArrowEntity, now: number): void {
    const candidates = this.arrows.filter(other => {
      if (other.id === bonusArrow.id || other.state !== 'IDLE' || other.mechanic === 'LOCKED') {
        return false;
      }
      return bonusArrow.cells.some(bc =>
        other.cells.some(oc => Math.abs(bc.x - oc.x) <= 2 && Math.abs(bc.y - oc.y) <= 2)
      );
    });
    const head = bonusArrow.cells[0];
    let releasedAny = false;
    let progress = true;
    while (progress) {
      progress = false;
      for (const candidate of candidates) {
        if (candidate.state !== 'IDLE' || candidate.mechanic === 'LOCKED') {
          continue;
        }
        const ray = this.rayTracer.traceLaunchRay(
          candidate,
          candidate.headDir,
          this.arrows,
          this.gridSize,
          this.portals
        );
        if (ray.clear) {
          this.launchArrow(candidate, ray.waypoints, ray.totalSteps, now);
          releasedAny = true;
          progress = true;
        }
      }
    }
    this.addHint(head.x, head.y, releasedAny ? 'БОНУС!' : 'ПУТЬ ОТКРЫТ!', '#fabd2f', now);
  }

  private findArrowAt(gx: number, gy: number): ArrowEntity | null {
    const cellX = Math.floor(gx);
    const cellY = Math.floor(gy);
    for (const arrow of this.arrows) {
      if (arrow.cells.some(c => c.x === cellX && c.y === cellY)) {
        return arrow;
      }
    }
    let bestArrow: ArrowEntity | null = null;
    let bestDist = 0.65;
    for (const arrow of this.arrows) {
      for (const cell of arrow.cells) {
        const dist = Math.hypot(cell.x + 0.5 - gx, cell.y + 0.5 - gy);
        if (dist < bestDist) {
          bestDist = dist;
          bestArrow = arrow;
        }
      }
    }
    return bestArrow;
  }

  private triggerBlockedBump(
    arrow: ArrowEntity,
    maxSteps: number,
    waypoints: Point[],
    hitPoint: Point | null
  ): void {
    arrow.state = 'BLOCKED';
    arrow.blockedProgress = 0;
    arrow.blockedMaxSteps = waypoints.length > 1 ? maxSteps : Math.min(maxSteps, 2.2);
    arrow.blockedWaypoints = waypoints;
    arrow.blockedHitPoint = hitPoint;
  }

  private unlockMatchingArrows(keyColorId: string | undefined, now: number): void {
    if (!keyColorId) {
      return;
    }
    this.arrows.forEach(arrow => {
      if (arrow.mechanic === 'LOCKED' && arrow.keyColorId === keyColorId) {
        arrow.mechanic = 'NORMAL';
        const head = arrow.cells[0];
        this.addHint(head.x, head.y, 'ОТКРЫТО!', '#b8bb26', now);
      }
    });
  }

  private addHint(x: number, y: number, text: string, color: string, now: number): void {
    this.hints.push({
      x,
      y,
      text,
      color,
      startTime: now,
      durationMs: 850
    });
  }
}
