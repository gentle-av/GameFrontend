import { ArrowGenerator } from './ArrowGenerator.js';
const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
};
export class ArrowsWorld {
    constructor() {
        this.baseGridSize = 11;
        this.gridSize = 11;
        this.arrows = [];
        this.level = 1;
        this.score = 0;
        this.lives = 3;
        this.maxLives = 3;
        this.clearedCount = 0;
        this.isDead = false;
        this.hints = [];
        this.generator = new ArrowGenerator();
        this.reset();
    }
    reset() {
        this.level = 1;
        this.score = 0;
        this.lives = this.maxLives;
        this.clearedCount = 0;
        this.isDead = false;
        this.hints = [];
        this.buildLevel();
    }
    buildLevel() {
        this.gridSize = Math.min(16, this.baseGridSize + Math.floor((this.level - 1) / 2));
        this.lives = this.maxLives;
        this.arrows = this.generator.generate(this.gridSize, this.level);
    }
    update(dtMs, now) {
        let levelCompleted = false;
        const escapeSpeed = 24;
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
            this.addHint(mid, mid, `УРОВЕНЬ ${this.level}`, '#b8bb26', now);
            return true;
        }
        return false;
    }
    handleCellClick(gridX, gridY, now) {
        if (this.isDead) {
            return 'NONE';
        }
        const target = this.findArrowAt(gridX, gridY);
        if (!target || target.state !== 'IDLE') {
            return 'NONE';
        }
        if (target.mechanic === 'LOCKED') {
            const head = target.cells[0];
            this.addHint(head.x, head.y, 'НУЖЕН КЛЮЧ!', '#fabd2f', now);
            this.triggerBlockedBump(target, 0.35, head);
            return 'NONE';
        }
        const useTailEnd = this.shouldLaunchFromTail(target, gridX, gridY);
        const launchDir = useTailEnd ? target.tailDir : target.headDir;
        const orderedCells = useTailEnd ? [...target.cells].reverse() : target.cells;
        const rayResult = this.traceLaunchRay(orderedCells[0], launchDir, target.id);
        if (!rayResult.clear) {
            this.lives = Math.max(0, this.lives - 1);
            this.triggerBlockedBump(target, rayResult.freeSteps, rayResult.hitPoint);
            this.addHint(orderedCells[0].x, orderedCells[0].y, this.lives > 0 ? '-1 ♥' : 'КРАХ!', '#fb4934', now);
            if (this.lives <= 0) {
                this.isDead = true;
            }
            return 'BLOCKED';
        }
        if (target.mechanic === 'FROZEN' && target.frozenHits > 0) {
            target.frozenHits = 0;
            target.mechanic = 'NORMAL';
            this.score += 15 * this.level;
            this.addHint(orderedCells[0].x, orderedCells[0].y, 'ЛЁД СНЯТ!', '#83a598', now);
            return 'THAWED';
        }
        if (useTailEnd) {
            target.cells = orderedCells;
            const oldHead = target.headDir;
            target.headDir = target.tailDir;
            target.tailDir = oldHead;
        }
        if (target.mechanic === 'KEY') {
            this.unlockMatchingArrows(target.keyColorId, now);
        }
        target.state = 'ESCAPING';
        target.escapeDir = launchDir;
        target.escapeProgress = 0;
        target.escapeDistance = this.gridSize + target.cells.length + 2;
        this.clearedCount += 1;
        this.score += (10 + target.cells.length * 2) * this.level;
        return 'ESCAPED';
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
    shouldLaunchFromTail(arrow, gx, gy) {
        if (arrow.mechanic !== 'DOUBLE') {
            return false;
        }
        const head = arrow.cells[0];
        const tail = arrow.cells[arrow.cells.length - 1];
        const distHead = Math.hypot(head.x + 0.5 - gx, head.y + 0.5 - gy);
        const distTail = Math.hypot(tail.x + 0.5 - gx, tail.y + 0.5 - gy);
        return distTail < distHead;
    }
    traceLaunchRay(origin, dir, selfId) {
        const occupied = new Set();
        this.arrows.forEach(other => {
            if (other.id !== selfId && other.state !== 'ESCAPING') {
                other.cells.forEach(c => occupied.add(`${c.x},${c.y}`));
            }
        });
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        let steps = 0;
        while (cx >= 0 && cx < this.gridSize && cy >= 0 && cy < this.gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                return {
                    clear: false,
                    freeSteps: steps,
                    hitPoint: { x: cx - vec.x * 0.45, y: cy - vec.y * 0.45 }
                };
            }
            steps += 1;
            cx += vec.x;
            cy += vec.y;
        }
        return { clear: true, freeSteps: steps, hitPoint: null };
    }
    triggerBlockedBump(arrow, freeSteps, hitPoint) {
        arrow.state = 'BLOCKED';
        arrow.blockedProgress = 0;
        arrow.blockedMaxSteps = Math.min(freeSteps + 0.32, 2.2);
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
    getPathPoints(arrow) {
        let shift = 0;
        let dir = arrow.headDir;
        if (arrow.state === 'ESCAPING') {
            shift = arrow.escapeProgress;
            dir = arrow.escapeDir;
        }
        else if (arrow.state === 'BLOCKED') {
            shift = Math.sin(arrow.blockedProgress * Math.PI) * arrow.blockedMaxSteps;
        }
        if (shift <= 0.0001) {
            return arrow.cells.map(c => ({ ...c }));
        }
        const vec = DIR_VECTORS[dir];
        const extendedHead = {
            x: arrow.cells[0].x + vec.x * shift,
            y: arrow.cells[0].y + vec.y * shift
        };
        const track = [extendedHead, ...arrow.cells];
        const targetLen = arrow.cells.length - 1;
        const result = [extendedHead];
        let remaining = targetLen;
        for (let i = 0; i < track.length - 1 && remaining > 0.0001; i++) {
            const a = track[i];
            const b = track[i + 1];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            if (segLen <= 0.0001) {
                continue;
            }
            if (segLen <= remaining) {
                result.push({ x: b.x, y: b.y });
                remaining -= segLen;
            }
            else {
                const t = remaining / segLen;
                result.push({
                    x: a.x + (b.x - a.x) * t,
                    y: a.y + (b.y - a.y) * t
                });
                remaining = 0;
            }
        }
        return result;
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
}
//# sourceMappingURL=ArrowsWorld.js.map