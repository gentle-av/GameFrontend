import { ArrowsWorld } from './core/ArrowsWorld.js';
import { InputController } from './input/InputController.js';
import { ArrowsGameRenderer } from './renderers/ArrowsGameRenderer.js';
export class ArrowsGame {
    constructor(canvas, hudElement, timerBoxElement, timerElement, comboBadgeElement, comboTextElement, comboBarElement, livesElement, levelElement, scoreElement, bestScoreElement, restartButton, initialBestScore = 0, onGameOver, onLevelStart) {
        this.bestScore = 0;
        this.inputController = null;
        this.rafId = null;
        this.lastFrameTime = 0;
        this.lastShownSecond = -1;
        this.deathStartTime = 0;
        this.deathDurationMs = 4200;
        this.isPaused = false;
        this.pauseStartedAt = 0;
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
        this.inputController = new InputController(canvas, (normX, normY) => this.handleTap(normX, normY), () => {
            if (!this.isPaused && this.world.isGameOver()) {
                this.start();
            }
        });
        this.restartButton.addEventListener('click', () => this.start());
    }
    setBestScore(best) {
        this.bestScore = Math.max(this.bestScore, best);
        this.bestScoreElement.textContent = this.bestScore.toString();
    }
    setPaused(paused) {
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
    destroy() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        this.inputController?.destroy();
    }
    start() {
        this.isPaused = false;
        this.world.reset();
        this.deathStartTime = 0;
        this.restartButton.classList.add('hidden');
        this.updateHud();
        this.onLevelStartCallback?.(true);
        this.startLoop();
    }
    startLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
        }
        this.lastFrameTime = performance.now();
        this.rafId = requestAnimationFrame(now => this.frame(now));
    }
    frame(now) {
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
                this.onGameOverCallback?.(this.world.getScore(), this.world.getLevel(), this.world.getClearedCount());
                this.updateHud(now);
            }
            else if (status.leveledUp) {
                this.updateHud(now);
                this.onLevelStartCallback?.(false);
            }
            else if (this.world.isTimedLevel()) {
                const sec = this.world.getTimeLeftSeconds();
                if (sec !== this.lastShownSecond) {
                    this.updateTimerDisplay();
                }
            }
            this.updateComboDisplay(now);
        }
        const deathProgress = this.world.isGameOver() && this.deathStartTime > 0
            ? Math.min(1, (now - this.deathStartTime) / this.deathDurationMs)
            : 0;
        this.renderer.render(this.world, now, deathProgress);
        if (!this.world.isGameOver() || deathProgress < 1) {
            this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
        }
        else {
            this.rafId = null;
        }
    }
    handleTap(normX, normY) {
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
        }
        else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
        }
        this.updateHud();
        if (this.world.isGameOver()) {
            this.deathStartTime = now;
            this.restartButton.classList.remove('hidden');
            this.onGameOverCallback?.(this.world.getScore(), this.world.getLevel(), this.world.getClearedCount());
        }
    }
    triggerErrorFlash() {
        this.canvas.classList.remove('arrows-canvas-error');
        void this.canvas.offsetWidth;
        this.canvas.classList.add('arrows-canvas-error');
    }
    updateHud(now = performance.now()) {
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
        }
        else {
            this.lastShownSecond = -1;
            this.timerBoxElement.classList.remove('arrows-stat-timer-urgent');
        }
        this.updateComboDisplay(now);
    }
    updateComboDisplay(now) {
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
    updateTimerDisplay() {
        const sec = this.world.getTimeLeftSeconds();
        this.lastShownSecond = sec;
        this.timerElement.textContent = `${sec}с`;
        this.timerBoxElement.classList.toggle('arrows-stat-timer-urgent', sec <= 10 && sec > 0);
    }
}
//# sourceMappingURL=ArrowsGame.js.map