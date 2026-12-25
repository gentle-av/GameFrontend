import { ArrowsWorld } from './core/ArrowsWorld.js';
import { InputController } from './input/InputController.js';
import { ArrowsGameRenderer } from './renderers/ArrowsGameRenderer.js';

export class ArrowsGame {
  private canvas: HTMLCanvasElement;
  private world: ArrowsWorld;
  private renderer: ArrowsGameRenderer;
  private hudElement: HTMLElement;
  private timerBoxElement: HTMLElement;
  private timerElement: HTMLElement;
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
  private lastShownSecond: number = -1;
  private deathStartTime: number = 0;
  private readonly deathDurationMs: number = 4200;
  private isPaused: boolean = false;
  private onLevelStartCallback?: (isNewRun: boolean) => void;
  private comboBadgeElement: HTMLElement;
  private comboTextElement: HTMLElement;
  private comboBarElement: HTMLElement;
  private pauseStartedAt: number = 0;

  constructor(
    canvas: HTMLCanvasElement,
    hudElement: HTMLElement,
    timerBoxElement: HTMLElement,
    timerElement: HTMLElement,
    comboBadgeElement: HTMLElement,
    comboTextElement: HTMLElement,
    comboBarElement: HTMLElement,
    livesElement: HTMLElement,
    levelElement: HTMLElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    restartButton: HTMLButtonElement,
    initialBestScore: number = 0,
    onGameOver?: (score: number, level: number, lines: number) => void,
    onLevelStart?: (isNewRun: boolean) => void
  ) {
    this.canvas = canvas;
    this.hudElement = hudElement;
    this.timerBoxElement = timerBoxElement;
    this.timerElement = timerElement;
    this.comboBadgeElement = comboBadgeElement;
    this.comboTextElement = comboTextElement;
    this.comboBarElement = comboBarElement;
    this.livesElement = livesElement;
    this.levelElement = levelElement;
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.restartButton = restartButton;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.onLevelStartCallback = onLevelStart;
    this.world = new ArrowsWorld();
    this.renderer = new ArrowsGameRenderer(canvas);
    this.inputController = new InputController(
      canvas,
      (normX, normY) => this.handleTap(normX, normY),
      () => {
        if (!this.isPaused && this.world.isGameOver()) {
          this.start();
        }
      }
    );
    this.restartButton.addEventListener('click', () => this.start());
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
    if (this.pauseStartedAt > 0) {
      this.world.shiftComboTimer(now - this.pauseStartedAt);
      this.pauseStartedAt = 0;
    }
    this.lastFrameTime = now;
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
    this.onLevelStartCallback?.(true);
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
      const status = this.world.update(dtMs, now);
      if (status.timedOut) {
        this.deathStartTime = now;
        this.triggerErrorFlash();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([60, 30, 90]);
        }
        this.restartButton.classList.remove('hidden');
        this.onGameOverCallback?.(
          this.world.getScore(),
          this.world.getLevel(),
          this.world.getClearedCount()
        );
        this.updateHud(now);
      } else if (status.leveledUp) {
        this.updateHud(now);
        this.onLevelStartCallback?.(false);
      } else if (this.world.isTimedLevel()) {
        const sec = this.world.getTimeLeftSeconds();
        if (sec !== this.lastShownSecond) {
          this.updateTimerDisplay();
        }
      }
      this.updateComboDisplay(now);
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
    if (outcome === 'BLOCKED') {
      this.triggerErrorFlash();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([40, 25, 65]);
      }
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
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

  private triggerErrorFlash(): void {
    this.canvas.classList.remove('arrows-canvas-error');
    void this.canvas.offsetWidth;
    this.canvas.classList.add('arrows-canvas-error');
  }

  private updateHud(now: number = performance.now()): void {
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
    const isTimed = this.world.isTimedLevel();
    this.hudElement.classList.toggle('arrows-hud-timed', isTimed);
    this.timerBoxElement.classList.toggle('hidden', !isTimed);
    if (isTimed) {
      this.updateTimerDisplay();
    } else {
      this.lastShownSecond = -1;
      this.timerBoxElement.classList.remove('arrows-stat-timer-urgent');
    }
    this.updateComboDisplay(now);
  }

  private updateComboDisplay(now: number): void {
    if (this.world.isGameOver()) {
      this.comboBadgeElement.classList.add('hidden');
      return;
    }
    const combo = this.world.getComboInfo(now);
    if (combo.multiplier <= 1 || combo.remainingMs <= 0) {
      this.comboBadgeElement.classList.add('hidden');
      return;
    }
    this.comboBadgeElement.classList.remove('hidden');
    this.comboTextElement.textContent = `🔥 Комбо ×${combo.multiplier} • ${(combo.remainingMs / 1000).toFixed(1)}с`;
    this.comboBarElement.style.transform = `scaleX(${Math.min(1, Math.max(0, combo.remainingMs / combo.windowMs))})`;
  }

  private updateTimerDisplay(): void {
    const sec = this.world.getTimeLeftSeconds();
    this.lastShownSecond = sec;
    this.timerElement.textContent = `${sec}с`;
    this.timerBoxElement.classList.toggle('arrows-stat-timer-urgent', sec <= 10 && sec > 0);
  }
}
