import { ArrowGenerator } from './ArrowsGenerator.js';
const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
};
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
        }
        else {
            this.levelTimeLimitMs = null;
            this.levelTimeLeftMs = 0;
        }
    }
    update(dtMs, now) {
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
            this.triggerBlockedBump(target, rayResult.totalSteps + 0.32, rayResult.waypoints, rayResult.hitPoint);
            this.addHint(target.cells[0].x, target.cells[0].y, this.lives > 0 ? '-1 ♥' : 'КРАХ!', '#fb4934', now);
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
    launchArrow(arrow, waypoints, totalSteps, now) {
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
    isTimedLevel() {
        return this.levelTimeLimitMs !== null;
    }
    getTimeLeftSeconds() {
        return Math.ceil(this.levelTimeLeftMs / 1000);
    }
    getDeathReason() {
        return this.deathReason;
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
    traceLaunchRay(arrow, dir) {
        const occupied = new Set();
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
        const waypoints = [];
        while (cx >= 0 && cx < this.gridSize && cy >= 0 && cy < this.gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                const stopPoint = { x: cx - vec.x * 0.45, y: cy - vec.y * 0.45 };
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
                    const stopPoint = { x: cx, y: cy };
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
        const exitEdge = {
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
    findPortalDestination(x, y) {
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
    getPortals() {
        return this.portals;
    }
    triggerBlockedBump(arrow, maxSteps, waypoints, hitPoint) {
        arrow.state = 'BLOCKED';
        arrow.blockedProgress = 0;
        arrow.blockedMaxSteps = waypoints.length > 1 ? maxSteps : Math.min(maxSteps, 2.2);
        arrow.blockedWaypoints = waypoints;
        arrow.blockedHitPoint = hitPoint;
    }
    getRenderSegments(arrow) {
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
    buildAnimatedSegments(arrow, advanceDist, waypoints) {
        if (waypoints.length <= 1) {
            const vec = DIR_VECTORS[arrow.headDir];
            const head = {
                x: arrow.cells[0].x + vec.x * advanceDist,
                y: arrow.cells[0].y + vec.y * advanceDist
            };
            const sliced = this.extractTailSlice([
                { x: head.x, y: head.y, jumpAfter: false },
                ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
            ], arrow.cells.length - 1);
            return [sliced.map(p => ({ x: p.x, y: p.y }))];
        }
        let remainingMove = advanceDist;
        let prev = arrow.cells[0];
        const headTrail = [];
        let currentHead = { ...prev };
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
        const fullTrack = [
            { x: currentHead.x, y: currentHead.y, jumpAfter: false },
            ...headTrail,
            ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
        ];
        const sliced = this.extractTailSlice(fullTrack, arrow.cells.length - 1);
        return this.splitByPortalJumps(sliced);
    }
    splitByPortalJumps(pts) {
        if (pts.length === 0) {
            return [];
        }
        const segments = [];
        let current = [{ x: pts[0].x, y: pts[0].y }];
        for (let i = 0; i < pts.length - 1; i++) {
            const curr = pts[i];
            const next = pts[i + 1];
            if (curr.jumpAfter) {
                if (current.length >= 2) {
                    segments.push(current);
                }
                current = [{ x: next.x, y: next.y }];
            }
            else {
                current.push({ x: next.x, y: next.y });
            }
        }
        if (current.length >= 2) {
            segments.push(current);
        }
        return segments;
    }
    extractTailSlice(track, targetLen) {
        const result = [{ ...track[0] }];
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
            }
            else {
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