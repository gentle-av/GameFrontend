import { BoardGenerator } from './core/BoardGenerator.js';
import { Food } from './core/Food.js';
import { LevelManager } from './core/LevelManager.js';
import { Snake } from './core/Snake.js';
import { Direction, FloatingPopup, Point, SnakeArtifact, SnakePortalPair } from './core/Types.js';
import { InputController } from './input/InputController.js';
import { GameRenderer } from './renderers/GameRenderer.js';

export class SnakeGame {
  private tileCount: number = 20;
  private gridSize: number = 20;
  private snake: Snake;
  private food: Food;
  private levelManager: LevelManager;
  private boardGenerator: BoardGenerator;
  private renderer: GameRenderer;
  private scoreElement: HTMLElement;
  private bestScoreElement: HTMLElement;
  private levelElement: HTMLElement;
  private effectBadgeElement: HTMLElement;
  private effectTextElement: HTMLElement;
  private effectBarElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private bestScore: number = 0;
  private obstacles: Point[] = [];
  private iceTiles: Point[] = [];
  private portals: SnakePortalPair[] = [];
  private artifact: SnakeArtifact | null = null;
  private speedBoostUntil: number = 0;
  private speedBoostDurationMs: number = 6500;
  private slowBoostUntil: number = 0;
  private slowBoostDurationMs: number = 7000;
  private popups: FloatingPopup[] = [];
  private score: number = 0;
  private rafId: number | null = null;
  private lastTickTime: number = 0;
  private lastProgress: number = 0.5;
  private isGameOver: boolean = false;
  private deathStartTime: number = 0;
  private impactPoint: Point | null = null;
  private readonly deathDurationMs: number = 5000;
  private inputController: InputController | null = null;
  private isPaused: boolean = false;
  private pauseStartedAt: number = 0;
  private onGameOverCallback?: (score: number, level: number) => void;
  private onLevelStartCallback?: (isNewRun: boolean) => void;

  constructor(
    canvas: HTMLCanvasElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    levelElement: HTMLElement,
    effectBadgeElement: HTMLElement,
    effectTextElement: HTMLElement,
    effectBarElement: HTMLElement,
    restartButton: HTMLButtonElement,
    initialBestScore: number = 0,
    onGameOver?: (score: number, level: number) => void,
    onLevelStart?: (isNewRun: boolean) => void
  ) {
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.levelElement = levelElement;
    this.effectBadgeElement = effectBadgeElement;
    this.effectTextElement = effectTextElement;
    this.effectBarElement = effectBarElement;
    this.restartButton = restartButton;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.onLevelStartCallback = onLevelStart;
    this.snake = new Snake();
    this.food = new Food(this.tileCount);
    this.levelManager = new LevelManager();
    this.boardGenerator = new BoardGenerator(this.tileCount);
    this.renderer = new GameRenderer(canvas, this.gridSize);
    this.inputController = new InputController(
      direction => this.handleDirectionInput(direction),
      canvas,
      () => {
        if (!this.isPaused && this.isGameOver) {
          this.start();
        }
      }
    );
    this.restartButton.addEventListener('click', () => this.start());
  }

  private handleDirectionInput(direction: Direction): void {
    if (this.isPaused || this.isGameOver) {
      return;
    }
    const head = this.snake.getHead();
    if (this.isIceAt(head)) {
      this.addPopup(head.x, head.y, 'ЛЁД!', '#83a598');
      return;
    }
    const status = this.snake.setDirection(direction);
    if (status === 'REVERSE_PENALTY') {
      const penalty = 5 * this.levelManager.getLevel();
      this.score = Math.max(0, this.score - penalty);
      this.updateHud();
      this.addPopup(head.x, head.y, `-${penalty} РАЗВОРОТ!`, '#fb4934');
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
    }
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.bestScoreElement.textContent = this.bestScore.toString();
  }

  public setPaused(paused: boolean): void {
    if (this.isPaused === paused) {
      return;
    }
    const now = performance.now();
    this.isPaused = paused;
    if (paused) {
      this.pauseStartedAt = now;
      return;
    }
    const pausedDelta = this.pauseStartedAt > 0 ? now - this.pauseStartedAt : 0;
    this.pauseStartedAt = 0;
    if (this.speedBoostUntil > 0) {
      this.speedBoostUntil += pausedDelta;
    }
    if (this.slowBoostUntil > 0) {
      this.slowBoostUntil += pausedDelta;
    }
    if (this.artifact) {
      this.artifact.expiresAt += pausedDelta;
    }
    if (!this.isGameOver) {
      this.lastTickTime = now - this.lastProgress * this.getCurrentTickInterval(now);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputController?.destroy();
  }

  public start(): void {
    this.isPaused = false;
    this.pauseStartedAt = 0;
    this.snake.reset();
    this.levelManager.reset();
    this.obstacles = this.boardGenerator.generate(this.snake.getSegments());
    const features = this.boardGenerator.generateFeatures(
      this.levelManager.getLevel(),
      this.snake.getSegments(),
      this.obstacles
    );
    this.iceTiles = features.iceTiles;
    this.portals = features.portals;
    this.artifact = null;
    this.speedBoostUntil = 0;
    this.slowBoostUntil = 0;
    this.popups = [];
    this.score = 0;
    this.lastProgress = 0.5;
    this.isGameOver = false;
    this.deathStartTime = 0;
    this.impactPoint = null;
    this.restartButton.classList.add('hidden');
    this.food.spawn(this.snake, this.getBlockedPoints());
    const now = performance.now();
    this.updateHud();
    this.updateEffectIndicator(now);
    this.onLevelStartCallback?.(true);
    this.renderer.render(
      this.snake,
      this.food,
      this.levelManager.getPalette(),
      this.lastProgress,
      0,
      this.levelManager.getLevel(),
      this.obstacles,
      null,
      this.score,
      this.iceTiles,
      this.portals,
      this.artifact,
      this.popups,
      now
    );
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.lastTickTime = performance.now();
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }

  private frame(now: number): void {
    if (this.isGameOver) {
      this.popups = this.popups.filter(p => now - p.startTime < p.durationMs);
      const deathElapsed = now - this.deathStartTime;
      const deathProgress = Math.min(1, Math.max(0, deathElapsed / this.deathDurationMs));
      this.renderer.render(
        this.snake,
        this.food,
        this.levelManager.getPalette(),
        this.lastProgress,
        deathProgress,
        this.levelManager.getLevel(),
        this.obstacles,
        this.impactPoint,
        this.score,
        this.iceTiles,
        this.portals,
        this.artifact,
        this.popups,
        now
      );
      if (deathProgress < 1) {
        this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      } else {
        this.rafId = null;
      }
      return;
    }
    if (this.isPaused) {
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      return;
    }
    this.popups = this.popups.filter(p => now - p.startTime < p.durationMs);
    if (this.artifact && now >= this.artifact.expiresAt) {
      this.artifact = null;
    }
    this.updateEffectIndicator(now);
    const tickInterval = this.getCurrentTickInterval(now);
    const elapsed = now - this.lastTickTime;
    if (elapsed >= tickInterval) {
      this.lastTickTime = now - (elapsed % tickInterval);
      this.tick(now);
      if (this.isGameOver) {
        return;
      }
    }
    this.lastProgress = (now - this.lastTickTime) / this.getCurrentTickInterval(now);
    this.renderer.render(
      this.snake,
      this.food,
      this.levelManager.getPalette(),
      this.lastProgress,
      0,
      this.levelManager.getLevel(),
      this.obstacles,
      null,
      this.score,
      this.iceTiles,
      this.portals,
      this.artifact,
      this.popups,
      now
    );
    this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
  }

  private tick(now: number): void {
    const rawNext = this.snake.getNextHead();
    const portalDest = this.resolvePortalDestination(rawNext);
    const nextHead = portalDest ?? rawNext;
    const hitWall =
      nextHead.x < 0 ||
      nextHead.x >= this.tileCount ||
      nextHead.y < 0 ||
      nextHead.y >= this.tileCount;
    const hitObstacle = this.obstacles.some(
      wall => wall.x === nextHead.x && wall.y === nextHead.y
    );
    if (hitWall || hitObstacle || this.snake.checkSelfCollision(nextHead)) {
      this.endGame(rawNext);
      return;
    }
    this.snake.move(portalDest ? nextHead : undefined);
    const head = this.snake.getHead();
    const foodPos = this.food.getPosition();
    if (head.x === foodPos.x && head.y === foodPos.y) {
      this.handleFoodEaten(now);
    } else if (
      this.artifact &&
      head.x === this.artifact.position.x &&
      head.y === this.artifact.position.y
    ) {
      this.handleArtifactCollected(this.artifact, now);
    }
  }

  private handleFoodEaten(now: number): void {
    const boostMult = now < this.speedBoostUntil ? 2 : 1;
    const gained = 10 * this.levelManager.getLevel() * boostMult;
    this.score += gained;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.snake.grow();
    this.renderer.triggerBite();
    const head = this.snake.getHead();
    if (boostMult > 1) {
      this.addPopup(head.x, head.y, `+${gained} ×2!`, '#fabd2f');
    }
    if (this.snake.getLength() + 1 > this.levelManager.getMaxSnakeLength()) {
      this.snake.trimToInitialLength();
      this.levelManager.nextLevel();
      const features = this.boardGenerator.generateFeatures(
        this.levelManager.getLevel(),
        this.snake.getSegments(),
        this.obstacles
      );
      this.iceTiles = features.iceTiles;
      this.portals = features.portals;
      this.artifact = null;
      this.addPopup(head.x, head.y, `УРОВЕНЬ ${this.levelManager.getLevel()}!`, '#b8bb26');
      this.onLevelStartCallback?.(false);
    } else if (!this.artifact && Math.random() < 0.36) {
      this.spawnRandomArtifact(now);
    }
    this.food.spawn(this.snake, this.getBlockedPoints());
    this.updateHud();
  }

  private handleArtifactCollected(artifact: SnakeArtifact, now: number): void {
    this.artifact = null;
    this.renderer.triggerBite();
    const head = this.snake.getHead();
    if (artifact.kind === 'POISON') {
      this.snake.shrink(2);
      const loss = 5 * this.levelManager.getLevel();
      this.score = Math.max(0, this.score - loss);
      this.addPopup(head.x, head.y, `ЯД! -2 ДЛИНЫ • -${loss}`, '#d3869b');
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([30, 20, 40]);
      }
    } else if (artifact.kind === 'SPEED') {
      this.slowBoostUntil = 0;
      const base = Math.max(this.speedBoostUntil, now);
      this.speedBoostUntil = base + 6500;
      this.speedBoostDurationMs = Math.max(6500, this.speedBoostUntil - now);
      this.score += 15 * this.levelManager.getLevel();
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      this.addPopup(head.x, head.y, 'УСКОРЕНИЕ • ×2 ОЧКИ!', '#fabd2f');
    } else {
      this.speedBoostUntil = 0;
      const base = Math.max(this.slowBoostUntil, now);
      this.slowBoostUntil = base + 7000;
      this.slowBoostDurationMs = Math.max(7000, this.slowBoostUntil - now);
      this.score += 10 * this.levelManager.getLevel();
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      this.addPopup(head.x, head.y, 'ЗАМЕДЛЕНИЕ • 7С', '#83a598');
    }
    this.updateEffectIndicator(now);
    this.updateHud();
  }

  private updateEffectIndicator(now: number): void {
    if (!this.isGameOver && now < this.speedBoostUntil) {
      const remMs = this.speedBoostUntil - now;
      const ratio = Math.min(1, Math.max(0, remMs / this.speedBoostDurationMs));
      this.effectBadgeElement.classList.remove('hidden', 'snake-effect-badge--slow');
      this.effectBadgeElement.classList.add('snake-effect-badge--speed');
      this.effectTextElement.textContent = `⚡ ${(remMs / 1000).toFixed(1)}с`;
      this.effectBarElement.style.transform = `scaleX(${ratio})`;
      return;
    }
    if (!this.isGameOver && now < this.slowBoostUntil) {
      const remMs = this.slowBoostUntil - now;
      const ratio = Math.min(1, Math.max(0, remMs / this.slowBoostDurationMs));
      this.effectBadgeElement.classList.remove('hidden', 'snake-effect-badge--speed');
      this.effectBadgeElement.classList.add('snake-effect-badge--slow');
      this.effectTextElement.textContent = `❄️ ${(remMs / 1000).toFixed(1)}с`;
      this.effectBarElement.style.transform = `scaleX(${ratio})`;
      return;
    }
    this.effectBadgeElement.classList.add('hidden');
  }

  private spawnRandomArtifact(now: number): void {
    const blocked = this.getBlockedPoints();
    const foodPos = this.food.getPosition();
    blocked.push(foodPos);
    const candidates: Point[] = [];
    for (let y = 0; y < this.tileCount; y++) {
      for (let x = 0; x < this.tileCount; x++) {
        const pt = { x, y };
        if (
          !this.snake.occupies(pt) &&
          !blocked.some(b => b.x === x && b.y === y)
        ) {
          candidates.push(pt);
        }
      }
    }
    if (candidates.length === 0) {
      return;
    }
    const spot = candidates[Math.floor(Math.random() * candidates.length)];
    const roll = Math.random();
    const kind = roll < 0.4 ? 'POISON' : roll < 0.72 ? 'SPEED' : 'SLOW';
    this.artifact = {
      kind,
      position: spot,
      expiresAt: now + 11000
    };
  }

  private resolvePortalDestination(point: Point): Point | null {
    for (const portal of this.portals) {
      if (portal.entry.x === point.x && portal.entry.y === point.y) {
        return { ...portal.exit };
      }
      if (portal.exit.x === point.x && portal.exit.y === point.y) {
        return { ...portal.entry };
      }
    }
    return null;
  }

  private isIceAt(point: Point): boolean {
    return this.iceTiles.some(tile => tile.x === point.x && tile.y === point.y);
  }

  private getBlockedPoints(): Point[] {
    const pts: Point[] = [...this.obstacles];
    for (const portal of this.portals) {
      pts.push(portal.entry, portal.exit);
    }
    if (this.artifact) {
      pts.push(this.artifact.position);
    }
    return pts;
  }

  private getCurrentTickInterval(now: number): number {
    const levelOffset = now < this.speedBoostUntil ? 2 : now < this.slowBoostUntil ? -2 : 0;
    return this.levelManager.getTickInterval(levelOffset);
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({
      x,
      y,
      text,
      color,
      startTime: performance.now(),
      durationMs: 900
    });
  }

  private updateHud(): void {
    this.scoreElement.textContent = this.score.toString();
    this.bestScoreElement.textContent = this.bestScore.toString();
    this.levelElement.textContent = this.levelManager.getLevel().toString();
  }

  private endGame(collisionTarget: Point): void {
    this.isGameOver = true;
    this.speedBoostUntil = 0;
    this.slowBoostUntil = 0;
    this.effectBadgeElement.classList.add('hidden');
    this.deathStartTime = performance.now();
    const head = this.snake.getHead();
    this.impactPoint = {
      x: (head.x + collisionTarget.x) / 2,
      y: (head.y + collisionTarget.y) / 2
    };
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([45, 30, 80]);
    }
    this.restartButton.classList.remove('hidden');
    this.onGameOverCallback?.(this.score, this.levelManager.getLevel());
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }
}
