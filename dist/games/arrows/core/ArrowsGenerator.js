export const ARROW_PALETTES = [
    { id: 'orange', main: '#fe8019', light: '#fabd2f', dark: '#d65d0e' },
    { id: 'green', main: '#b8bb26', light: '#ebdbb2', dark: '#79740e' },
    { id: 'blue', main: '#83a598', light: '#fbf1c7', dark: '#458588' },
    { id: 'purple', main: '#d3869b', light: '#fbf1c7', dark: '#b16286' },
    { id: 'aqua', main: '#8ec07c', light: '#fbf1c7', dark: '#689d6a' },
    { id: 'yellow', main: '#fabd2f', light: '#fbf1c7', dark: '#d79921' }
];
const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
};
const ALL_DIRS = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
export class ArrowGenerator {
    constructor() {
        this.nextId = 1;
    }
    generate(gridSize, level) {
        for (let attempt = 0; attempt < 25; attempt++) {
            const arrows = this.tryBuildSolvableBoard(gridSize, level);
            if (arrows.length >= 6) {
                return arrows;
            }
        }
        return this.tryBuildSolvableBoard(gridSize, 1);
    }
    tryBuildSolvableBoard(gridSize, level) {
        const occupied = new Set();
        const activeMask = this.buildBoardMask(gridSize, level);
        const createdReverseOrder = [];
        const targetCount = Math.min(34, Math.floor(gridSize * gridSize * 0.14) + level * 2);
        const maxLen = Math.min(9, 4 + Math.floor(level / 2));
        for (let step = 0; step < targetCount * 14 && createdReverseOrder.length < targetCount; step++) {
            const candidate = this.spawnSingleArrow(gridSize, activeMask, occupied, maxLen);
            if (!candidate) {
                continue;
            }
            candidate.cells.forEach(pt => occupied.add(`${pt.x},${pt.y}`));
            createdReverseOrder.push(candidate);
        }
        const playableOrder = [...createdReverseOrder].reverse();
        this.applySpecialMechanics(playableOrder, level);
        return playableOrder;
    }
    buildBoardMask(gridSize, level) {
        const mask = Array.from({ length: gridSize }, () => Array(gridSize).fill(true));
        const shapeType = (level - 1) % 4;
        const center = (gridSize - 1) / 2;
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (shapeType === 1) {
                    const dist = Math.abs(x - center) + Math.abs(y - center);
                    mask[y][x] = dist <= gridSize * 0.72;
                }
                else if (shapeType === 2) {
                    const dx = x - center;
                    const dy = y - center;
                    mask[y][x] = Math.hypot(dx, dy) <= gridSize * 0.54;
                }
                else if (shapeType === 3) {
                    const inCornerX = x < 2 || x >= gridSize - 2;
                    const inCornerY = y < 2 || y >= gridSize - 2;
                    mask[y][x] = !(inCornerX && inCornerY);
                }
            }
        }
        return mask;
    }
    spawnSingleArrow(gridSize, mask, occupied, maxLen) {
        const freeCells = [];
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (mask[y][x] && !occupied.has(`${x},${y}`)) {
                    freeCells.push({ x, y });
                }
            }
        }
        if (freeCells.length < 3) {
            return null;
        }
        const head = freeCells[Math.floor(Math.random() * freeCells.length)];
        const validExitDirs = ALL_DIRS.filter(dir => this.isRayClear(head, dir, gridSize, occupied));
        if (validExitDirs.length === 0) {
            return null;
        }
        const headDir = validExitDirs[Math.floor(Math.random() * validExitDirs.length)];
        const desiredLen = 3 + Math.floor(Math.random() * Math.max(2, maxLen - 2));
        const cells = [head];
        const localUsed = new Set([`${head.x},${head.y}`]);
        const backVec = { x: -DIR_VECTORS[headDir].x, y: -DIR_VECTORS[headDir].y };
        const neck = { x: head.x + backVec.x, y: head.y + backVec.y };
        if (neck.x < 0 ||
            neck.x >= gridSize ||
            neck.y < 0 ||
            neck.y >= gridSize ||
            !mask[neck.y][neck.x] ||
            occupied.has(`${neck.x},${neck.y}`)) {
            return null;
        }
        cells.push(neck);
        localUsed.add(`${neck.x},${neck.y}`);
        while (cells.length < desiredLen) {
            const tip = cells[cells.length - 1];
            const prev = cells[cells.length - 2];
            const continueDir = { x: tip.x - prev.x, y: tip.y - prev.y };
            const neighbors = ALL_DIRS.map(d => DIR_VECTORS[d])
                .map(v => ({ x: tip.x + v.x, y: tip.y + v.y, isStraight: v.x === continueDir.x && v.y === continueDir.y }))
                .filter(pt => pt.x >= 0 &&
                pt.x < gridSize &&
                pt.y >= 0 &&
                pt.y < gridSize &&
                mask[pt.y][pt.x] &&
                !occupied.has(`${pt.x},${pt.y}`) &&
                !localUsed.has(`${pt.x},${pt.y}`));
            if (neighbors.length === 0) {
                break;
            }
            const turns = neighbors.filter(n => !n.isStraight);
            const pool = turns.length > 0 && Math.random() < 0.68 ? turns : neighbors;
            const chosen = pool[Math.floor(Math.random() * pool.length)];
            cells.push({ x: chosen.x, y: chosen.y });
            localUsed.add(`${chosen.x},${chosen.y}`);
        }
        if (cells.length < 3) {
            return null;
        }
        const tail = cells[cells.length - 1];
        const beforeTail = cells[cells.length - 2];
        const tailDir = this.vectorToDir(tail.x - beforeTail.x, tail.y - beforeTail.y);
        const palette = ARROW_PALETTES[Math.floor(Math.random() * ARROW_PALETTES.length)];
        return {
            id: this.nextId++,
            cells,
            headDir,
            tailDir,
            mechanic: 'NORMAL',
            palette,
            frozenHits: 0,
            state: 'IDLE',
            escapeDir: headDir,
            escapeDistance: gridSize + cells.length + 2,
            escapeProgress: 0,
            blockedProgress: 0,
            blockedMaxSteps: 0,
            blockedHitPoint: null
        };
    }
    applySpecialMechanics(arrows, level) {
        if (level >= 3 && arrows.length >= 6) {
            const keyIdx = Math.floor(Math.random() * Math.max(1, Math.floor(arrows.length * 0.45)));
            const lockIdx = keyIdx + 2 + Math.floor(Math.random() * Math.max(1, arrows.length - keyIdx - 2));
            if (lockIdx < arrows.length) {
                const keyArrow = arrows[keyIdx];
                const lockArrow = arrows[lockIdx];
                const lockPalette = ARROW_PALETTES[0];
                keyArrow.mechanic = 'KEY';
                keyArrow.palette = lockPalette;
                keyArrow.keyColorId = lockPalette.id;
                lockArrow.mechanic = 'LOCKED';
                lockArrow.palette = lockPalette;
                lockArrow.keyColorId = lockPalette.id;
            }
        }
        arrows.forEach((arrow, index) => {
            if (arrow.mechanic !== 'NORMAL') {
                return;
            }
            if (level >= 4 && index % 5 === 3) {
                arrow.mechanic = 'FROZEN';
                arrow.frozenHits = 1;
                return;
            }
            if (level >= 2 && index % 4 === 1) {
                arrow.mechanic = 'DOUBLE';
            }
        });
    }
    isRayClear(origin, dir, gridSize, occupied) {
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                return false;
            }
            cx += vec.x;
            cy += vec.y;
        }
        return true;
    }
    vectorToDir(dx, dy) {
        if (dx > 0)
            return 'RIGHT';
        if (dx < 0)
            return 'LEFT';
        if (dy > 0)
            return 'DOWN';
        return 'UP';
    }
}
//# sourceMappingURL=ArrowsGenerator.js.map