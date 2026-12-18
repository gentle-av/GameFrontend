import { ArrowsWorld } from './core/ArrowsWorld.js';
import { InputController } from './input/InputController.js';
import { ArrowsGameRenderer } from './renderers/ArrowsGameRenderer.js';

export class ArrowsGame {
  private world: ArrowsWorld;
  private renderer: ArrowsGameRenderer;
  private livesElement: HTMLElement;
  private levelElement: HTMLElement;
  private scoreElement: HTMLElement;
  private bestScoreElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private onGameOverCallback?: (score: number, level: number, lines: number) => void;
  private bestScore: number = 0;
  private inputController: InputController | null = null;
  private rafId: number | null = null;
  private lastFrameTime: number = 0;
  private deathStartTime: number = 0;
  private readonly deathDurationMs: number = 4200;
  private isPaused: boolean = false;

  constructor(
    canvas: HTMLCanvasElement,
    livesElement: HTMLElement,
    levelElement: HTMLElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    restartButton: HTMLButtonElement,
    initialBestScore: number = 0,
    onGameOver?: (score: number, level: number, lines: number) => void
  ) {
    this.livesElement = livesElement;
    this.levelElement = levelElement;
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.restartButton = restartButton;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.world = new ArrowsWorld();
    this.renderer = new ArrowsGameRenderer(canvas);
    this.inputController = new InputController(canvas, (normX, normY) =>
      this.handleTap(normX, normY)
    );
    this.restartButton.addEventListener('click', () => this.start());
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.bestScoreElement.textContent = this.bestScore.toString();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!paused) {
      this.lastFrameTime = performance.now();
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
    this.world.reset();
    this.deathStartTime = 0;
    this.restartButton.classList.add('hidden');
    this.updateHud();
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }

  private frame(now: number): void {
    const dtMs = Math.min(64, Math.max(0, now - this.lastFrameTime));
    this.lastFrameTime = now;
    if (!this.isPaused) {
      const leveledUp = this.world.update(dtMs, now);
      if (leveledUp) {
        this.updateHud();
      }
    }
    const deathProgress =
      this.world.isGameOver() && this.deathStartTime > 0
        ? Math.min(1, (now - this.deathStartTime) / this.deathDurationMs)
        : 0;
    this.renderer.render(this.world, now, deathProgress);
    if (!this.world.isGameOver() || deathProgress < 1) {
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
    } else {
      this.rafId = null;
    }
  }

  private handleTap(normX: number, normY: number): void {
    if (this.isPaused || this.world.isGameOver()) {
      return;
    }
    const gridSize = this.world.getGridSize();
    const gx = normX * gridSize;
    const gy = normY * gridSize;
    const now = performance.now();
    const outcome = this.world.handleCellClick(gx, gy, now);
    if (outcome === 'NONE') {
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(outcome === 'BLOCKED' ? [40, 25, 65] : 12);
    }
    this.updateHud();
    if (this.world.isGameOver()) {
      this.deathStartTime = now;
      this.restartButton.classList.remove('hidden');
      this.onGameOverCallback?.(
        this.world.getScore(),
        this.world.getLevel(),
        this.world.getClearedCount()
      );
    }
  }

  private updateHud(): void {
    const currentScore = this.world.getScore();
    if (currentScore > this.bestScore) {
      this.bestScore = currentScore;
    }
    const lives = this.world.getLives();
    const maxLives = this.world.getMaxLives();
    this.livesElement.textContent = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, maxLives - lives));
    this.levelElement.textContent = this.world.getLevel().toString();
    this.scoreElement.textContent = currentScore.toString();
    this.bestScoreElement.textContent = this.bestScore.toString();
  }
}
