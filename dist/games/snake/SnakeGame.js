import { BoardGenerator } from './core/BoardGenerator.js';
import { Food } from './core/Food.js';
import { LevelManager } from './core/LevelManager.js';
import { Snake } from './core/Snake.js';
import { InputController } from './input/InputController.js';
import { GameRenderer } from './renderers/GameRenderer.js';
export class SnakeGame {
    constructor(canvas, scoreElement, bestScoreElement, levelElement, effectBadgeElement, effectTextElement, effectBarElement, restartButton, initialBestScore = 0, onGameOver, onLevelStart, keybindings) {
        this.tileCount = 20;
        this.gridSize = 20;
        this.bestScore = 0;
        this.obstacles = [];
        this.iceTiles = [];
        this.portals = [];
        this.artifact = null;
        this.shieldCharges = 0;
        this.wallWarning = null;
        this.nextWallShiftAt = 0;
        this.speedBoostUntil = 0;
        this.speedBoostDurationMs = 6500;
        this.slowBoostUntil = 0;
        this.slowBoostDurationMs = 7000;
        this.popups = [];
        this.score = 0;
        this.rafId = null;
        this.lastTickTime = 0;
        this.lastProgress = 0.5;
        this.isGameOver = false;
        this.deathStartTime = 0;
        this.impactPoint = null;
        this.deathDurationMs = 5000;
        this.inputController = null;
        this.isPaused = false;
        this.pauseStartedAt = 0;
        this.burrows = [];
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
        this.inputController = new InputController(direction => this.handleDirectionInput(direction), canvas, () => {
            if (!this.isPaused && this.isGameOver) {
                this.start();
            }
        }, keybindings);
        this.restartButton.addEventListener('click', () => this.start());
    }
    handleDirectionInput(direction) {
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
        const pausedDelta = this.pauseStartedAt > 0 ? now - this.pauseStartedAt : 0;
        this.pauseStartedAt = 0;
        if (this.speedBoostUntil > 0) {
            this.speedBoostUntil += pausedDelta;
        }
        if (this.slowBoostUntil > 0) {
            this.slowBoostUntil += pausedDelta;
        }
        if (this.nextWallShiftAt > 0) {
            this.nextWallShiftAt += pausedDelta;
        }
        if (this.wallWarning) {
            this.wallWarning.triggerAt += pausedDelta;
        }
        if (this.artifact) {
            this.artifact.expiresAt += pausedDelta;
        }
        if (!this.isGameOver) {
            this.lastTickTime = now - this.lastProgress * this.getCurrentTickInterval(now);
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
        this.pauseStartedAt = 0;
        this.snake.reset();
        this.levelManager.reset();
        this.obstacles = this.boardGenerator.generate(this.snake.getSegments());
        const features = this.boardGenerator.generateFeatures(this.levelManager.getLevel(), this.snake.getSegments(), this.obstacles);
        this.iceTiles = features.iceTiles;
        this.portals = features.portals;
        this.burrows = features.burrows;
        this.artifact = null;
        this.shieldCharges = 0;
        this.wallWarning = null;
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
        this.nextWallShiftAt = now + 15000;
        this.updateHud();
        this.updateEffectIndicator(now);
        this.onLevelStartCallback?.(true);
        this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, 0, this.levelManager.getLevel(), this.obstacles, null, this.score, this.iceTiles, this.portals, this.burrows, this.artifact, this.popups, now, this.isWrapWallsLevel(), this.wallWarning, this.shieldCharges > 0);
        this.startLoop();
    }
    startLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
        }
        this.lastTickTime = performance.now();
        this.rafId = requestAnimationFrame(now => this.frame(now));
    }
    frame(now) {
        const wrapWalls = this.isWrapWallsLevel();
        if (this.isGameOver) {
            this.popups = this.popups.filter(p => now - p.startTime < p.durationMs);
            const deathElapsed = now - this.deathStartTime;
            const deathProgress = Math.min(1, Math.max(0, deathElapsed / this.deathDurationMs));
            this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, deathProgress, this.levelManager.getLevel(), this.obstacles, this.impactPoint, this.score, this.iceTiles, this.portals, this.burrows, this.artifact, this.popups, now, wrapWalls, null, false);
            if (deathProgress < 1) {
                this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
            }
            else {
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
        this.updateDynamicWalls(now);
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
        this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, 0, this.levelManager.getLevel(), this.obstacles, null, this.score, this.iceTiles, this.portals, this.burrows, this.artifact, this.popups, now, wrapWalls, this.wallWarning, this.shieldCharges > 0);
        this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
    }
    updateDynamicWalls(now) {
        if (this.levelManager.getLevel() < 4) {
            this.wallWarning = null;
            return;
        }
        if (!this.wallWarning && now >= this.nextWallShiftAt) {
            const blocked = [...this.getBlockedPoints(), this.food.getPosition(), ...this.iceTiles];
            const plan = this.boardGenerator.pickWallRelocation(this.obstacles, this.snake.getSegments(), blocked);
            if (plan) {
                this.wallWarning = {
                    from: plan.from,
                    to: plan.to,
                    triggerAt: now + 3000
                };
            }
            else {
                this.nextWallShiftAt = now + 8000;
            }
            return;
        }
        if (this.wallWarning && now >= this.wallWarning.triggerAt) {
            const { from, to } = this.wallWarning;
            this.wallWarning = null;
            this.nextWallShiftAt = now + 15000 + Math.floor(Math.random() * 5000);
            const stillFree = !this.snake.occupies(to) &&
                !(this.food.getPosition().x === to.x && this.food.getPosition().y === to.y);
            if (stillFree) {
                this.obstacles = this.obstacles.map(w => (w.x === from.x && w.y === from.y ? to : w));
                this.addPopup(to.x, to.y, 'СДВИГ СТЕНЫ!', '#fe8019');
            }
        }
    }
    tick(now) {
        const rawNext = this.snake.getNextHead();
        let wrapped = false;
        let candidate = { ...rawNext };
        const outOfBounds = candidate.x < 0 ||
            candidate.x >= this.tileCount ||
            candidate.y < 0 ||
            candidate.y >= this.tileCount;
        if (outOfBounds) {
            if (!this.isWrapWallsLevel()) {
                this.endGame(rawNext);
                return;
            }
            candidate = {
                x: (candidate.x + this.tileCount) % this.tileCount,
                y: (candidate.y + this.tileCount) % this.tileCount
            };
            wrapped = true;
        }
        const portalDest = this.resolvePortalDestination(candidate);
        const burrowDest = portalDest ? null : this.resolveBurrowDestination(candidate);
        const nextHead = portalDest ?? burrowDest ?? candidate;
        const obstacleIndex = this.obstacles.findIndex(wall => wall.x === nextHead.x && wall.y === nextHead.y);
        const hitSelf = this.snake.checkSelfCollision(nextHead);
        if (obstacleIndex !== -1) {
            if (this.shieldCharges > 0) {
                this.shieldCharges -= 1;
                this.obstacles.splice(obstacleIndex, 1);
                if (this.wallWarning &&
                    this.wallWarning.from.x === nextHead.x &&
                    this.wallWarning.from.y === nextHead.y) {
                    this.wallWarning = null;
                }
                const bonus = 20 * this.levelManager.getLevel();
                this.score += bonus;
                this.addPopup(nextHead.x, nextHead.y, `ЩИТ РАЗБИЛ СТЕНУ! +${bonus}`, '#b8bb26');
                this.updateEffectIndicator(now);
            }
            else {
                this.endGame(rawNext);
                return;
            }
        }
        else if (hitSelf) {
            if (this.shieldCharges > 0) {
                this.shieldCharges -= 1;
                this.addPopup(nextHead.x, nextHead.y, 'ЩИТ: СКВОЗЬ ХВОСТ!', '#b8bb26');
                this.updateEffectIndicator(now);
            }
            else {
                this.endGame(rawNext);
                return;
            }
        }
        const jumped = wrapped || Boolean(portalDest) || Boolean(burrowDest);
        this.snake.move(jumped ? nextHead : undefined);
        if (burrowDest) {
            this.addPopup(nextHead.x, nextHead.y, 'НОРА!', '#fe8019');
        }
        if (wrapped && this.snake.getLength() > 3) {
            this.snake.shrink(1);
            this.addPopup(nextHead.x, nextHead.y, 'ПОРТАЛ СТЕНЫ -1', '#83a598');
        }
        const head = this.snake.getHead();
        const foodPos = this.food.getPosition();
        if (head.x === foodPos.x && head.y === foodPos.y) {
            this.handleFoodEaten(now);
        }
        else if (this.artifact &&
            head.x === this.artifact.position.x &&
            head.y === this.artifact.position.y) {
            this.handleArtifactCollected(this.artifact, now);
        }
        this.updateHud();
    }
    handleFoodEaten(now) {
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
            const features = this.boardGenerator.generateFeatures(this.levelManager.getLevel(), this.snake.getSegments(), this.obstacles);
            this.iceTiles = features.iceTiles;
            this.portals = features.portals;
            this.burrows = features.burrows;
            this.artifact = null;
            this.wallWarning = null;
            this.nextWallShiftAt = now + 15000;
            const lvl = this.levelManager.getLevel();
            const banner = lvl % 3 === 0 ? `УРОВЕНЬ ${lvl} • СТЕНКИ-ПОРТАЛЫ!` : `УРОВЕНЬ ${lvl}!`;
            this.addPopup(head.x, head.y, banner, '#b8bb26');
            this.onLevelStartCallback?.(false);
        }
        else if (!this.artifact && Math.random() < 0.38) {
            this.spawnRandomArtifact(now);
        }
        this.food.spawn(this.snake, this.getBlockedPoints());
        this.updateHud();
    }
    resolveBurrowDestination(point) {
        const entered = this.burrows.some(b => b.x === point.x && b.y === point.y);
        if (!entered || this.burrows.length < 2) {
            return null;
        }
        const others = this.burrows.filter(b => b.x !== point.x || b.y !== point.y);
        const safeExits = others.filter(b => !this.snake.occupies(b) &&
            !this.obstacles.some(w => w.x === b.x && w.y === b.y));
        const pool = safeExits.length > 0 ? safeExits : others;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        return { ...chosen };
    }
    handleArtifactCollected(artifact, now) {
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
        }
        else if (artifact.kind === 'SPEED') {
            this.slowBoostUntil = 0;
            const base = Math.max(this.speedBoostUntil, now);
            this.speedBoostUntil = base + 6500;
            this.speedBoostDurationMs = Math.max(6500, this.speedBoostUntil - now);
            this.score += 15 * this.levelManager.getLevel();
            if (this.score > this.bestScore) {
                this.bestScore = this.score;
            }
            this.addPopup(head.x, head.y, 'УСКОРЕНИЕ • ×2 ОЧКИ!', '#fabd2f');
        }
        else if (artifact.kind === 'SLOW') {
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
        else {
            this.shieldCharges = 1;
            this.score += 15 * this.levelManager.getLevel();
            if (this.score > this.bestScore) {
                this.bestScore = this.score;
            }
            this.addPopup(head.x, head.y, 'ЩИТ АКТИВЕН!', '#b8bb26');
        }
        this.updateEffectIndicator(now);
        this.updateHud();
    }
    updateEffectIndicator(now) {
        if (!this.isGameOver && now < this.speedBoostUntil) {
            const remMs = this.speedBoostUntil - now;
            const ratio = Math.min(1, Math.max(0, remMs / this.speedBoostDurationMs));
            this.effectBadgeElement.classList.remove('hidden', 'snake-effect-badge--slow');
            this.effectBadgeElement.classList.add('snake-effect-badge--speed');
            const shieldTag = this.shieldCharges > 0 ? ' • 🛡' : '';
            this.effectTextElement.textContent = `⚡ ${(remMs / 1000).toFixed(1)}с${shieldTag}`;
            this.effectBarElement.style.transform = `scaleX(${ratio})`;
            return;
        }
        if (!this.isGameOver && now < this.slowBoostUntil) {
            const remMs = this.slowBoostUntil - now;
            const ratio = Math.min(1, Math.max(0, remMs / this.slowBoostDurationMs));
            this.effectBadgeElement.classList.remove('hidden', 'snake-effect-badge--speed');
            this.effectBadgeElement.classList.add('snake-effect-badge--slow');
            const shieldTag = this.shieldCharges > 0 ? ' • 🛡' : '';
            this.effectTextElement.textContent = `❄️ ${(remMs / 1000).toFixed(1)}с${shieldTag}`;
            this.effectBarElement.style.transform = `scaleX(${ratio})`;
            return;
        }
        if (!this.isGameOver && this.shieldCharges > 0) {
            this.effectBadgeElement.classList.remove('hidden', 'snake-effect-badge--speed', 'snake-effect-badge--slow');
            this.effectTextElement.textContent = '🛡 Щит';
            this.effectBarElement.style.transform = 'scaleX(1)';
            return;
        }
        this.effectBadgeElement.classList.add('hidden');
    }
    spawnRandomArtifact(now) {
        const blocked = this.getBlockedPoints();
        const foodPos = this.food.getPosition();
        blocked.push(foodPos);
        const candidates = [];
        for (let y = 0; y < this.tileCount; y++) {
            for (let x = 0; x < this.tileCount; x++) {
                const pt = { x, y };
                if (!this.snake.occupies(pt) &&
                    !blocked.some(b => b.x === x && b.y === y)) {
                    candidates.push(pt);
                }
            }
        }
        if (candidates.length === 0) {
            return;
        }
        const spot = candidates[Math.floor(Math.random() * candidates.length)];
        const roll = Math.random();
        const kind = roll < 0.34 ? 'POISON' : roll < 0.62 ? 'SPEED' : roll < 0.85 ? 'SLOW' : 'SHIELD';
        this.artifact = {
            kind,
            position: spot,
            expiresAt: now + 11000
        };
    }
    isWrapWallsLevel() {
        return this.levelManager.getLevel() % 3 === 0;
    }
    resolvePortalDestination(point) {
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
    isIceAt(point) {
        return this.iceTiles.some(tile => tile.x === point.x && tile.y === point.y);
    }
    getBlockedPoints() {
        const pts = [...this.obstacles, ...this.burrows];
        for (const portal of this.portals) {
            pts.push(portal.entry, portal.exit);
        }
        if (this.artifact) {
            pts.push(this.artifact.position);
        }
        if (this.wallWarning) {
            pts.push(this.wallWarning.to);
        }
        return pts;
    }
    getCurrentTickInterval(now) {
        const levelOffset = now < this.speedBoostUntil ? 2 : now < this.slowBoostUntil ? -2 : 0;
        return this.levelManager.getTickInterval(levelOffset);
    }
    addPopup(x, y, text, color) {
        this.popups.push({
            x,
            y,
            text,
            color,
            startTime: performance.now(),
            durationMs: 900
        });
    }
    updateHud() {
        this.scoreElement.textContent = this.score.toString();
        this.bestScoreElement.textContent = this.bestScore.toString();
        this.levelElement.textContent = this.levelManager.getLevel().toString();
    }
    endGame(collisionTarget) {
        this.isGameOver = true;
        this.speedBoostUntil = 0;
        this.slowBoostUntil = 0;
        this.shieldCharges = 0;
        this.wallWarning = null;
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
//# sourceMappingURL=SnakeGame.js.map