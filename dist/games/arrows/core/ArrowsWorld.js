import { ArrowsGenerator } from '../generation/ArrowsGenerator.js';
import { ArrowSegmentAnimator } from '../physics/ArrowSegmentAnimator.js';
import { RayTracer } from '../physics/RayTracer.js';
export class ArrowsWorld {
    constructor() {
        this.baseGridSize = 20;
        this.gridSize = 20;
        this.arrows = [];
        this.portals = [];
        this.level = 1;
        this.score = 0;
        this.lives = 3;
        this.maxLives = 3;
        this.clearedCount = 0;
        this.isDead = false;
        this.deathReason = null;
        this.levelTimeLimitMs = null;
        this.levelTimeLeftMs = 0;
        this.hints = [];
        this.comboWindowMs = 1500;
        this.comboMultiplier = 1;
        this.comboExpiresAt = 0;
        this.timerStarted = false;
        this.rayTracer = new RayTracer();
        this.segmentAnimator = new ArrowSegmentAnimator();
        this.generator = new ArrowsGenerator(this.rayTracer);
        this.reset();
    }
    reset() {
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
    shiftComboTimer(deltaMs) {
        if (this.comboExpiresAt > 0 && deltaMs > 0) {
            this.comboExpiresAt += deltaMs;
        }
    }
    getComboInfo(now) {
        if (this.comboMultiplier <= 1 || now >= this.comboExpiresAt) {
            return { multiplier: 1, remainingMs: 0, windowMs: this.comboWindowMs };
        }
        return {
            multiplier: this.comboMultiplier,
            remainingMs: this.comboExpiresAt - now,
            windowMs: this.comboWindowMs
        };
    }
    buildLevel() {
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
        }
        else {
            this.levelTimeLimitMs = null;
            this.levelTimeLeftMs = 0;
        }
    }
    update(dtMs, now) {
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
            }
            else if (arrow.state === 'SLIDING') {
                arrow.slideProgress += (dtMs / 1000) * slideSpeed;
                if (arrow.slideProgress >= arrow.slideDistance) {
                    arrow.cells = arrow.slideTargetCells.map(c => ({ ...c }));
                    arrow.state = 'IDLE';
                    arrow.slideProgress = 0;
                    arrow.slideDistance = 0;
                    arrow.slideWaypoints = [];
                    arrow.slideTargetCells = [];
                }
            }
            else if (arrow.state === 'BLOCKED') {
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
            const banner = this.levelTimeLimitMs !== null
                ? `УРОВЕНЬ ${this.level} • ${Math.round(this.levelTimeLimitMs / 1000)}С`
                : `УРОВЕНЬ ${this.level}`;
            this.addHint(mid, mid, banner, '#b8bb26', now);
            return { leveledUp: true, timedOut: false };
        }
        return { leveledUp: false, timedOut: false };
    }
    handleCellClick(gridX, gridY, now) {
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
        const rayResult = this.rayTracer.traceLaunchRay(target, target.headDir, this.arrows, this.gridSize, this.portals);
        if (target.mechanic === 'ICE' && !rayResult.clear) {
            return this.handleIceArrowSlide(target, now);
        }
        if (!rayResult.clear) {
            this.comboMultiplier = 1;
            this.comboExpiresAt = 0;
            this.lives = Math.max(0, this.lives - 1);
            this.triggerBlockedBump(target, rayResult.totalSteps + 0.32, rayResult.waypoints, rayResult.hitPoint);
            this.addHint(target.cells[0].x, target.cells[0].y, this.lives > 0 ? '-1 ♥' : 'КРАХ!', '#fb4934', now);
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
    handleIceArrowSlide(arrow, now) {
        const slideRay = this.rayTracer.traceIceSlide(arrow, arrow.headDir, this.arrows, this.gridSize, this.portals);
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
    getRenderSegments(arrow) {
        return this.segmentAnimator.getRenderSegments(arrow);
    }
    getPortals() {
        return this.portals;
    }
    isTimedLevel() {
        return this.levelTimeLimitMs !== null;
    }
    getTimeLeftSeconds() {
        return Math.ceil(this.levelTimeLeftMs / 1000);
    }
    getDeathReason() {
        return this.deathReason;
    }
    getGridSize() {
        return this.gridSize;
    }
    getArrows() {
        return this.arrows;
    }
    getLevel() {
        return this.level;
    }
    getScore() {
        return this.score;
    }
    getLives() {
        return this.lives;
    }
    getMaxLives() {
        return this.maxLives;
    }
    getClearedCount() {
        return this.clearedCount;
    }
    isGameOver() {
        return this.isDead;
    }
    getHints() {
        return this.hints;
    }
    launchArrow(arrow, waypoints, totalSteps, now, advanceCombo = false) {
        if (advanceCombo) {
            if (this.comboExpiresAt > 0 && now < this.comboExpiresAt) {
                this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
            }
            else {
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
    triggerBonusCascade(bonusArrow, now) {
        const candidates = this.arrows.filter(other => {
            if (other.id === bonusArrow.id || other.state !== 'IDLE' || other.mechanic === 'LOCKED') {
                return false;
            }
            return bonusArrow.cells.some(bc => other.cells.some(oc => Math.abs(bc.x - oc.x) <= 2 && Math.abs(bc.y - oc.y) <= 2));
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
                const ray = this.rayTracer.traceLaunchRay(candidate, candidate.headDir, this.arrows, this.gridSize, this.portals);
                if (ray.clear) {
                    this.launchArrow(candidate, ray.waypoints, ray.totalSteps, now);
                    releasedAny = true;
                    progress = true;
                }
            }
        }
        this.addHint(head.x, head.y, releasedAny ? 'БОНУС!' : 'ПУТЬ ОТКРЫТ!', '#fabd2f', now);
    }
    findArrowAt(gx, gy) {
        const cellX = Math.floor(gx);
        const cellY = Math.floor(gy);
        for (const arrow of this.arrows) {
            if (arrow.cells.some(c => c.x === cellX && c.y === cellY)) {
                return arrow;
            }
        }
        let bestArrow = null;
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
    triggerBlockedBump(arrow, maxSteps, waypoints, hitPoint) {
        arrow.state = 'BLOCKED';
        arrow.blockedProgress = 0;
        arrow.blockedMaxSteps = waypoints.length > 1 ? maxSteps : Math.min(maxSteps, 2.2);
        arrow.blockedWaypoints = waypoints;
        arrow.blockedHitPoint = hitPoint;
    }
    unlockMatchingArrows(keyColorId, now) {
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
    addHint(x, y, text, color, now) {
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
//# sourceMappingURL=ArrowsWorld.js.map