import { ArrowGenerator } from './ArrowsGenerator.js';
import { ArrowDirection, ArrowEntity, FloatingHint, Point, PortalPair } from './Types.js';

const DIR_VECTORS: Record<ArrowDirection, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 }
};

interface TrackNode {
  x: number;
  y: number;
  jumpAfter: boolean;
}

export class ArrowsWorld {
  private readonly baseGridSize: number = 20;
  private gridSize: number = 20;
  private generator: ArrowGenerator;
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

  constructor() {
    this.generator = new ArrowGenerator();
    this.reset();
  }

  public reset(): void {
    this.level = 1;
    this.score = 0;
    this.lives = this.maxLives;
    this.clearedCount = 0;
    this.isDead = false;
    this.hints = [];
    this.buildLevel();
  }

  private buildLevel(): void {
    this.gridSize = Math.min(24, this.baseGridSize + Math.floor((this.level - 1) / 2));
    this.lives = this.maxLives;
    this.deathReason = null;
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
    if (!this.isDead && this.levelTimeLimitMs !== null) {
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

  public handleCellClick(gridX: number, gridY: number, now: number): 'ESCAPED' | 'BLOCKED' | 'NONE' {
    if (this.isDead) {
      return 'NONE';
    }
    const target = this.findArrowAt(gridX, gridY);
    if (!target || target.state !== 'IDLE') {
      return 'NONE';
    }
    if (target.mechanic === 'LOCKED') {
      const head = target.cells[0];
      const penalty = 15 * this.level;
      this.score = Math.max(0, this.score - penalty);
      this.addHint(head.x, head.y, `-${penalty} • НУЖЕН КЛЮЧ!`, '#fabd2f', now);
      this.triggerBlockedBump(target, 0.35, [], head);
      return 'BLOCKED';
    }
    const launchDir = target.headDir;
    const rayResult = this.traceLaunchRay(target, launchDir);
    if (!rayResult.clear) {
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
    this.launchArrow(target, rayResult.waypoints, rayResult.totalSteps, now);
    if (target.mechanic === 'BONUS') {
      this.triggerBonusCascade(target, now);
    }
    return 'ESCAPED';
  }

  private launchArrow(
    arrow: ArrowEntity,
    waypoints: Point[],
    totalSteps: number,
    now: number
  ): void {
    if (arrow.mechanic === 'KEY') {
      this.unlockMatchingArrows(arrow.keyColorId, now);
    }
    arrow.state = 'ESCAPING';
    arrow.escapeDir = arrow.headDir;
    arrow.escapeWaypoints = waypoints;
    arrow.escapeProgress = 0;
    arrow.escapeDistance = totalSteps + arrow.cells.length + 2;
    this.clearedCount += 1;
    this.score += (10 + arrow.cells.length * 2) * this.level;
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
        const ray = this.traceLaunchRay(candidate, candidate.headDir);
        if (ray.clear) {
          this.launchArrow(candidate, ray.waypoints, ray.totalSteps, now);
          releasedAny = true;
          progress = true;
        }
      }
    }
    this.addHint(head.x, head.y, releasedAny ? 'БОНУС!' : 'ПУТЬ ОТКРЫТ!', '#fabd2f', now);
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

  private traceLaunchRay(
    arrow: ArrowEntity,
    dir: ArrowDirection
  ): {
    clear: boolean;
    freeSteps: number;
    totalSteps: number;
    waypoints: Point[];
    hitPoint: Point | null;
  } {
    const occupied = new Set<string>();
    this.arrows.forEach(other => {
      if (other.id !== arrow.id && other.state !== 'ESCAPING') {
        other.cells.forEach(c => occupied.add(`${c.x},${c.y}`));
      }
    });
    const origin = arrow.cells[0];
    const vec = DIR_VECTORS[dir];
    let cx = origin.x + vec.x;
    let cy = origin.y + vec.y;
    let steps = 0;
    let totalSteps = 0;
    let jumps = 0;
    const waypoints: Point[] = [];
    while (cx >= 0 && cx < this.gridSize && cy >= 0 && cy < this.gridSize) {
      if (occupied.has(`${cx},${cy}`)) {
        const stopPoint: Point = { x: cx - vec.x * 0.45, y: cy - vec.y * 0.45 };
        waypoints.push(stopPoint);
        return {
          clear: false,
          freeSteps: steps,
          totalSteps: totalSteps + 0.55,
          waypoints,
          hitPoint: stopPoint
        };
      }
      steps += 1;
      totalSteps += 1;
      const warped = this.findPortalDestination(cx, cy);
      if (warped) {
        jumps += 1;
        if (jumps > 4) {
          const stopPoint: Point = { x: cx, y: cy };
          waypoints.push(stopPoint);
          return {
            clear: false,
            freeSteps: steps,
            totalSteps,
            waypoints,
            hitPoint: stopPoint
          };
        }
        waypoints.push({ x: cx, y: cy }, { x: warped.x, y: warped.y });
        cx = warped.x + vec.x;
        cy = warped.y + vec.y;
        continue;
      }
      cx += vec.x;
      cy += vec.y;
    }
    const exitEdge: Point = {
      x: cx + vec.x * (arrow.cells.length + 2),
      y: cy + vec.y * (arrow.cells.length + 2)
    };
    waypoints.push(exitEdge);
    return {
      clear: true,
      freeSteps: steps,
      totalSteps: totalSteps + arrow.cells.length + 2,
      waypoints,
      hitPoint: null
    };
  }

  private findPortalDestination(x: number, y: number): Point | null {
    for (const portal of this.portals) {
      if (portal.entry.x === x && portal.entry.y === y) {
        return portal.exit;
      }
      if (portal.exit.x === x && portal.exit.y === y) {
        return portal.entry;
      }
    }
    return null;
  }

  public getPortals(): PortalPair[] {
    return this.portals;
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

  public getRenderSegments(arrow: ArrowEntity): Point[][] {
    if (arrow.state === 'IDLE') {
      return [arrow.cells.map(c => ({ ...c }))];
    }
    if (arrow.state === 'BLOCKED') {
      const shift = Math.sin(arrow.blockedProgress * Math.PI) * arrow.blockedMaxSteps;
      if (shift <= 0.0001) {
        return [arrow.cells.map(c => ({ ...c }))];
      }
      return this.buildAnimatedSegments(arrow, shift, arrow.blockedWaypoints);
    }
    return this.buildAnimatedSegments(arrow, arrow.escapeProgress, arrow.escapeWaypoints);
  }

  private buildAnimatedSegments(
    arrow: ArrowEntity,
    advanceDist: number,
    waypoints: Point[]
  ): Point[][] {
    if (waypoints.length <= 1) {
      const vec = DIR_VECTORS[arrow.headDir];
      const head: Point = {
        x: arrow.cells[0].x + vec.x * advanceDist,
        y: arrow.cells[0].y + vec.y * advanceDist
      };
      const sliced = this.extractTailSlice(
        [
          { x: head.x, y: head.y, jumpAfter: false },
          ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
        ],
        arrow.cells.length - 1
      );
      return [sliced.map(p => ({ x: p.x, y: p.y }))];
    }
    let remainingMove = advanceDist;
    let prev = arrow.cells[0];
    const headTrail: TrackNode[] = [];
    let currentHead: Point = { ...prev };
    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      const isJump = i % 2 === 1;
      if (isJump) {
        headTrail.unshift({ x: wp.x, y: wp.y, jumpAfter: true });
        prev = wp;
        currentHead = { ...wp };
        continue;
      }
      const segLen = Math.hypot(wp.x - prev.x, wp.y - prev.y);
      if (remainingMove <= segLen) {
        const t = segLen > 0 ? remainingMove / segLen : 0;
        currentHead = {
          x: prev.x + (wp.x - prev.x) * t,
          y: prev.y + (wp.y - prev.y) * t
        };
        remainingMove = 0;
        break;
      }
      remainingMove -= segLen;
      headTrail.unshift({ x: wp.x, y: wp.y, jumpAfter: false });
      prev = wp;
      currentHead = { ...wp };
    }
    const fullTrack: TrackNode[] = [
      { x: currentHead.x, y: currentHead.y, jumpAfter: false },
      ...headTrail,
      ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
    ];
    const sliced = this.extractTailSlice(fullTrack, arrow.cells.length - 1);
    return this.splitByPortalJumps(sliced);
  }

  private splitByPortalJumps(pts: TrackNode[]): Point[][] {
    if (pts.length === 0) {
      return [];
    }
    const segments: Point[][] = [];
    let current: Point[] = [{ x: pts[0].x, y: pts[0].y }];
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      if (curr.jumpAfter) {
        if (current.length >= 2) {
          segments.push(current);
        }
        current = [{ x: next.x, y: next.y }];
      } else {
        current.push({ x: next.x, y: next.y });
      }
    }
    if (current.length >= 2) {
      segments.push(current);
    }
    return segments;
  }

  private extractTailSlice(track: TrackNode[], targetLen: number): TrackNode[] {
    const result: TrackNode[] = [{ ...track[0] }];
    let remaining = targetLen;
    for (let i = 0; i < track.length - 1 && remaining > 0.0001; i++) {
      const a = track[i];
      const b = track[i + 1];
      if (a.jumpAfter) {
        result[result.length - 1].jumpAfter = true;
        result.push({ x: b.x, y: b.y, jumpAfter: false });
        continue;
      }
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen <= 0.0001) {
        continue;
      }
      if (segLen <= remaining) {
        result.push({ x: b.x, y: b.y, jumpAfter: false });
        remaining -= segLen;
      } else {
        const t = remaining / segLen;
        result.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          jumpAfter: false
        });
        remaining = 0;
      }
    }
    return result;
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
}
