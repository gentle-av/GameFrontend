import { ArrowsWorld } from './core/ArrowsWorld.js';
import { InputController } from './input/InputController.js';
import { ArrowsGameRenderer } from './renderers/ArrowsGameRenderer.js';
export class ArrowsGame {
    constructor(canvas, livesElement, levelElement, scoreElement, bestScoreElement, restartButton, initialBestScore = 0, onGameOver) {
        this.bestScore = 0;
        this.inputController = null;
        this.rafId = null;
        this.lastFrameTime = 0;
        this.deathStartTime = 0;
        this.deathDurationMs = 4200;
        this.isPaused = false;
        this.livesElement = livesElement;
        this.levelElement = levelElement;
        this.scoreElement = scoreElement;
        this.bestScoreElement = bestScoreElement;
        this.restartButton = restartButton;
        this.bestScore = initialBestScore;
        this.onGameOverCallback = onGameOver;
        this.world = new ArrowsWorld();
        this.renderer = new ArrowsGameRenderer(canvas);
        this.inputController = new InputController(canvas, (normX, normY) => this.handleTap(normX, normY));
        this.restartButton.addEventListener('click', () => this.start());
    }
    setBestScore(best) {
        this.bestScore = Math.max(this.bestScore, best);
        this.bestScoreElement.textContent = this.bestScore.toString();
    }
    setPaused(paused) {
        this.isPaused = paused;
        if (!paused) {
            this.lastFrameTime = performance.now();
        }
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
            const leveledUp = this.world.update(dtMs, now);
            if (leveledUp) {
                this.updateHud();
            }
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
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(outcome === 'BLOCKED' ? [40, 25, 65] : 12);
        }
        this.updateHud();
        if (this.world.isGameOver()) {
            this.deathStartTime = now;
            this.restartButton.classList.remove('hidden');
            this.onGameOverCallback?.(this.world.getScore(), this.world.getLevel(), this.world.getClearedCount());
        }
    }
    updateHud() {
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
//# sourceMappingURL=ArrowsGame.js.map