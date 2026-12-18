export const ARROW_PALETTES = [
    { id: 'orange', main: '#fe8019', light: '#fabd2f', dark: '#d65d0e' },
    { id: 'lime', main: '#b8bb26', light: '#ebdbb2', dark: '#79740e' },
    { id: 'blue', main: '#83a598', light: '#fbf1c7', dark: '#458588' },
    { id: 'purple', main: '#d3869b', light: '#fbf1c7', dark: '#b16286' },
    { id: 'aqua', main: '#8ec07c', light: '#fbf1c7', dark: '#689d6a' },
    { id: 'yellow', main: '#fabd2f', light: '#fbf1c7', dark: '#d79921' },
    { id: 'red', main: '#fb4934', light: '#fe8019', dark: '#cc241d' }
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
        let bestArrows = [];
        let bestPortals = [];
        for (let attempt = 0; attempt < 24; attempt++) {
            const candidate = this.buildSolvableDenseTangle(gridSize, level);
            if (candidate.arrows.length > bestArrows.length) {
                bestArrows = candidate.arrows;
                bestPortals = candidate.portals;
            }
            if (candidate.arrows.length >= Math.floor(gridSize * gridSize * 0.16)) {
                return candidate;
            }
        }
        return { arrows: bestArrows, portals: bestPortals };
    }
    buildSolvableDenseTangle(gridSize, level) {
        const mask = this.buildBoardMask(gridSize, level);
        const portals = this.reservePortalsWithLanes(gridSize, mask, level);
        const blockedForSnakes = new Set();
        portals.forEach(p => {
            blockedForSnakes.add(`${p.entry.x},${p.entry.y}`);
            blockedForSnakes.add(`${p.exit.x},${p.exit.y}`);
        });
        const rawSnakes = this.partitionGridIntoSnakes(gridSize, mask, level, blockedForSnakes, portals);
        const solvableOrder = this.orientAndSolveSnakes(rawSnakes, gridSize, portals);
        const activePortals = this.filterUsedPortals(solvableOrder, portals, gridSize);
        const entities = solvableOrder.map(item => ({
            id: this.nextId++,
            cells: item.cells,
            headDir: item.headDir,
            mechanic: 'NORMAL',
            palette: ARROW_PALETTES[0],
            state: 'IDLE',
            escapeDir: item.headDir,
            escapeWaypoints: [],
            escapeDistance: gridSize * 2 + item.cells.length + 2,
            escapeProgress: 0,
            blockedProgress: 0,
            blockedMaxSteps: 0,
            blockedWaypoints: [],
            blockedHitPoint: null
        }));
        this.assignVibrantColors(entities);
        this.applySpecialMechanics(entities, level);
        return { arrows: entities, portals: activePortals };
    }
    reservePortalsWithLanes(gridSize, mask, level) {
        if (level < 2) {
            return [];
        }
        const pairCount = Math.min(4, 1 + Math.floor((level - 2) / 3));
        const portalColors = ['#d3869b', '#83a598', '#8ec07c', '#fe8019'];
        const used = new Set();
        const pairs = [];
        for (let p = 0; p < pairCount; p++) {
            let placed = null;
            for (let tries = 0; tries < 60 && !placed; tries++) {
                const entryX = 3 + Math.floor(Math.random() * (gridSize - 6));
                const entryY = 3 + Math.floor(Math.random() * (gridSize - 6));
                if (!mask[entryY][entryX] || used.has(`${entryX},${entryY}`)) {
                    continue;
                }
                const dir = ALL_DIRS[Math.floor(Math.random() * ALL_DIRS.length)];
                const vec = DIR_VECTORS[dir];
                const feederHead = { x: entryX - vec.x, y: entryY - vec.y };
                const feederNeck = { x: entryX - vec.x * 2, y: entryY - vec.y * 2 };
                if (feederNeck.x < 1 ||
                    feederNeck.x >= gridSize - 1 ||
                    feederNeck.y < 1 ||
                    feederNeck.y >= gridSize - 1 ||
                    !mask[feederHead.y][feederHead.x] ||
                    !mask[feederNeck.y][feederNeck.x] ||
                    used.has(`${feederHead.x},${feederHead.y}`) ||
                    used.has(`${feederNeck.x},${feederNeck.y}`)) {
                    continue;
                }
                const exitCandidates = [];
                for (let y = 2; y < gridSize - 2; y++) {
                    for (let x = 2; x < gridSize - 2; x++) {
                        if (!mask[y][x] || used.has(`${x},${y}`)) {
                            continue;
                        }
                        if (x === entryX || y === entryY) {
                            continue;
                        }
                        if (Math.hypot(x - entryX, y - entryY) < 5) {
                            continue;
                        }
                        const nextX = x + vec.x;
                        const nextY = y + vec.y;
                        if (nextX >= 0 &&
                            nextX < gridSize &&
                            nextY >= 0 &&
                            nextY < gridSize &&
                            mask[nextY][nextX] &&
                            !used.has(`${nextX},${nextY}`)) {
                            exitCandidates.push({ x, y });
                        }
                    }
                }
                if (exitCandidates.length === 0) {
                    continue;
                }
                const exit = exitCandidates[Math.floor(Math.random() * exitCandidates.length)];
                used.add(`${entryX},${entryY}`);
                used.add(`${exit.x},${exit.y}`);
                placed = {
                    id: p + 1,
                    entry: { x: entryX, y: entryY },
                    exit,
                    color: portalColors[p % portalColors.length]
                };
            }
            if (placed) {
                pairs.push(placed);
            }
        }
        return pairs;
    }
    buildBoardMask(gridSize, level) {
        const mask = Array.from({ length: gridSize }, () => Array(gridSize).fill(true));
        const shapeType = (level - 1) % 4;
        const center = (gridSize - 1) / 2;
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (shapeType === 1) {
                    const dist = Math.abs(x - center) + Math.abs(y - center);
                    mask[y][x] = dist <= gridSize * 0.84;
                }
                else if (shapeType === 2) {
                    const dx = x - center;
                    const dy = y - center;
                    mask[y][x] = Math.hypot(dx, dy) <= gridSize * 0.6;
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
    partitionGridIntoSnakes(gridSize, mask, level, preOccupied, portals) {
        const used = new Set(preOccupied);
        const snakes = [];
        const maxLen = Math.min(12, 7 + Math.floor(level / 3));
        for (const portal of portals) {
            const nodes = [portal.entry, portal.exit];
            for (const node of nodes) {
                const dirs = [...ALL_DIRS].sort(() => Math.random() - 0.5);
                for (const dir of dirs) {
                    const vec = DIR_VECTORS[dir];
                    const head = { x: node.x - vec.x, y: node.y - vec.y };
                    const neck = { x: node.x - vec.x * 2, y: node.y - vec.y * 2 };
                    if (head.x >= 0 &&
                        head.x < gridSize &&
                        head.y >= 0 &&
                        head.y < gridSize &&
                        neck.x >= 0 &&
                        neck.x < gridSize &&
                        neck.y >= 0 &&
                        neck.y < gridSize &&
                        mask[head.y][head.x] &&
                        mask[neck.y][neck.x] &&
                        !used.has(`${head.x},${head.y}`) &&
                        !used.has(`${neck.x},${neck.y}`)) {
                        const path = this.growSnakeFromSeed([head, neck], gridSize, mask, used, maxLen);
                        snakes.push(path);
                        break;
                    }
                }
            }
        }
        const allCells = [];
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (mask[y][x] && !used.has(`${x},${y}`)) {
                    allCells.push({ x, y });
                }
            }
        }
        while (true) {
            let startCell = null;
            let minDegree = 99;
            const shuffled = [...allCells].sort(() => Math.random() - 0.5);
            for (const cell of shuffled) {
                if (used.has(`${cell.x},${cell.y}`)) {
                    continue;
                }
                const deg = this.countFreeNeighbors(cell, gridSize, mask, used);
                if (deg < minDegree) {
                    minDegree = deg;
                    startCell = cell;
                    if (deg <= 1) {
                        break;
                    }
                }
            }
            if (!startCell) {
                break;
            }
            const path = this.growSnakeFromSeed([startCell], gridSize, mask, used, maxLen);
            if (path.length >= 2) {
                snakes.push(path);
            }
            else {
                this.attachOrphanCell(startCell, snakes);
            }
        }
        return snakes;
    }
    growSnakeFromSeed(seed, gridSize, mask, used, maxLen) {
        const path = seed.map(p => ({ ...p }));
        path.forEach(p => used.add(`${p.x},${p.y}`));
        const roll = Math.random();
        const desiredLen = roll < 0.45
            ? 2 + Math.floor(Math.random() * 2)
            : roll < 0.82
                ? 4 + Math.floor(Math.random() * 3)
                : 7 + Math.floor(Math.random() * Math.max(1, maxLen - 6));
        const targetLen = Math.max(path.length, desiredLen);
        while (path.length < targetLen) {
            const curr = path[path.length - 1];
            const prev = path.length >= 2 ? path[path.length - 2] : null;
            const straightDx = prev ? curr.x - prev.x : 0;
            const straightDy = prev ? curr.y - prev.y : 0;
            const neighbors = ALL_DIRS.map(d => ({
                x: curr.x + DIR_VECTORS[d].x,
                y: curr.y + DIR_VECTORS[d].y
            })).filter(pt => pt.x >= 0 &&
                pt.x < gridSize &&
                pt.y >= 0 &&
                pt.y < gridSize &&
                mask[pt.y][pt.x] &&
                !used.has(`${pt.x},${pt.y}`));
            if (neighbors.length === 0) {
                break;
            }
            neighbors.sort((a, b) => {
                const degA = this.countFreeNeighbors(a, gridSize, mask, used);
                const degB = this.countFreeNeighbors(b, gridSize, mask, used);
                const turnA = prev && (a.x - curr.x !== straightDx || a.y - curr.y !== straightDy) ? 0 : 1;
                const turnB = prev && (b.x - curr.x !== straightDx || b.y - curr.y !== straightDy) ? 0 : 1;
                return degA + turnA * 0.6 - (degB + turnB * 0.6) + (Math.random() - 0.5) * 0.7;
            });
            const next = neighbors[0];
            path.push(next);
            used.add(`${next.x},${next.y}`);
        }
        return path;
    }
    filterUsedPortals(snakes, portals, gridSize) {
        return portals.filter(portal => snakes.some(snake => this.doesRayHitPortal(snake.cells[0], snake.headDir, gridSize, portal)));
    }
    doesRayHitPortal(origin, dir, gridSize, portal) {
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
            if ((portal.entry.x === cx && portal.entry.y === cy) ||
                (portal.exit.x === cx && portal.exit.y === cy)) {
                return true;
            }
            cx += vec.x;
            cy += vec.y;
        }
        return false;
    }
    countFreeNeighbors(pt, gridSize, mask, used) {
        let count = 0;
        for (const dir of ALL_DIRS) {
            const nx = pt.x + DIR_VECTORS[dir].x;
            const ny = pt.y + DIR_VECTORS[dir].y;
            if (nx >= 0 &&
                nx < gridSize &&
                ny >= 0 &&
                ny < gridSize &&
                mask[ny][nx] &&
                !used.has(`${nx},${ny}`)) {
                count += 1;
            }
        }
        return count;
    }
    attachOrphanCell(cell, snakes) {
        for (const snake of snakes) {
            const head = snake[0];
            if (Math.abs(head.x - cell.x) + Math.abs(head.y - cell.y) === 1) {
                snake.unshift(cell);
                return;
            }
            const tail = snake[snake.length - 1];
            if (Math.abs(tail.x - cell.x) + Math.abs(tail.y - cell.y) === 1) {
                snake.push(cell);
                return;
            }
        }
    }
    orientAndSolveSnakes(rawPaths, gridSize, portals) {
        const remaining = rawPaths.map((cells, idx) => ({ id: idx, cells: [...cells] }));
        const occupied = new Set();
        remaining.forEach(s => s.cells.forEach(c => occupied.add(`${c.x},${c.y}`)));
        const solved = [];
        while (remaining.length > 0) {
            const removableIndices = [];
            for (let i = 0; i < remaining.length; i++) {
                const path = remaining[i].cells;
                const forwardDir = this.vectorToDir(path[0].x - path[1].x, path[0].y - path[1].y);
                if (this.isRayClear(path[0], forwardDir, gridSize, occupied, portals)) {
                    removableIndices.push({ index: i, reversed: false, headDir: forwardDir });
                    continue;
                }
                const last = path.length - 1;
                const backwardDir = this.vectorToDir(path[last].x - path[last - 1].x, path[last].y - path[last - 1].y);
                if (this.isRayClear(path[last], backwardDir, gridSize, occupied, portals)) {
                    removableIndices.push({ index: i, reversed: true, headDir: backwardDir });
                }
            }
            if (removableIndices.length > 0) {
                const pick = removableIndices[Math.floor(Math.random() * removableIndices.length)];
                const item = remaining.splice(pick.index, 1)[0];
                const orientedCells = pick.reversed ? [...item.cells].reverse() : item.cells;
                orientedCells.forEach(c => occupied.delete(`${c.x},${c.y}`));
                solved.push({
                    cells: orientedCells,
                    headDir: pick.headDir
                });
            }
            else {
                const breakIdx = Math.floor(Math.random() * remaining.length);
                const stuck = remaining.splice(breakIdx, 1)[0];
                stuck.cells.forEach(c => occupied.delete(`${c.x},${c.y}`));
            }
        }
        return solved;
    }
    assignVibrantColors(arrows) {
        const cellOwner = new Map();
        arrows.forEach(arrow => {
            arrow.cells.forEach(c => cellOwner.set(`${c.x},${c.y}`, arrow));
        });
        arrows.forEach((arrow, index) => {
            const neighborColors = new Set();
            arrow.cells.forEach(c => {
                ALL_DIRS.forEach(dir => {
                    const vec = DIR_VECTORS[dir];
                    const adj = cellOwner.get(`${c.x + vec.x},${c.y + vec.y}`);
                    if (adj && adj.id !== arrow.id) {
                        neighborColors.add(adj.palette.id);
                    }
                });
            });
            const available = ARROW_PALETTES.filter(p => !neighborColors.has(p.id));
            const pool = available.length > 0 ? available : ARROW_PALETTES;
            arrow.palette = pool[(index + Math.floor(Math.random() * pool.length)) % pool.length];
        });
    }
    applySpecialMechanics(arrows, level) {
        if (arrows.length < 8) {
            return;
        }
        const usedIndices = new Set();
        if (level >= 2) {
            const maxByArrows = Math.floor(arrows.length / 4);
            const pairCount = Math.min(4, maxByArrows, 1 + Math.floor((level - 2) / 2));
            const lockPalettes = [
                ARROW_PALETTES[5],
                ARROW_PALETTES[3],
                ARROW_PALETTES[4],
                ARROW_PALETTES[0]
            ];
            for (let p = 0; p < pairCount; p++) {
                let keyIdx = -1;
                for (let t = 0; t < 25; t++) {
                    const cand = Math.floor(Math.random() * Math.max(1, Math.floor(arrows.length * 0.45)));
                    if (!usedIndices.has(cand)) {
                        keyIdx = cand;
                        break;
                    }
                }
                if (keyIdx === -1) {
                    continue;
                }
                let lockIdx = -1;
                const minLock = keyIdx + 3;
                for (let t = 0; t < 25; t++) {
                    const cand = minLock + Math.floor(Math.random() * Math.max(1, arrows.length - minLock));
                    if (cand < arrows.length && !usedIndices.has(cand)) {
                        lockIdx = cand;
                        break;
                    }
                }
                if (lockIdx === -1) {
                    continue;
                }
                usedIndices.add(keyIdx);
                usedIndices.add(lockIdx);
                const keyArrow = arrows[keyIdx];
                const lockArrow = arrows[lockIdx];
                const lockPalette = lockPalettes[p % lockPalettes.length];
                keyArrow.mechanic = 'KEY';
                keyArrow.palette = lockPalette;
                keyArrow.keyColorId = lockPalette.id;
                lockArrow.mechanic = 'LOCKED';
                lockArrow.palette = lockPalette;
                lockArrow.keyColorId = lockPalette.id;
            }
        }
        const bonusCount = level >= 5 ? 2 : 1;
        const deepStart = Math.max(2, Math.floor(arrows.length * 0.65));
        const deepCandidates = [];
        for (let i = arrows.length - 1; i >= deepStart; i--) {
            if (!usedIndices.has(i)) {
                deepCandidates.push(i);
            }
        }
        const bonusPalette = {
            id: 'bonus_gold',
            main: '#fabd2f',
            light: '#fbf1c7',
            dark: '#fe8019'
        };
        for (let b = 0; b < bonusCount && deepCandidates.length > 0; b++) {
            const pickPos = Math.floor(Math.random() * Math.min(deepCandidates.length, 4));
            const idx = deepCandidates.splice(pickPos, 1)[0];
            usedIndices.add(idx);
            arrows[idx].mechanic = 'BONUS';
            arrows[idx].palette = bonusPalette;
        }
    }
    isRayClear(origin, dir, gridSize, occupied, portals) {
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        let jumps = 0;
        while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                return false;
            }
            const warped = this.findPortalDestination(cx, cy, portals);
            if (warped) {
                jumps += 1;
                if (jumps > 4) {
                    return false;
                }
                cx = warped.x + vec.x;
                cy = warped.y + vec.y;
                continue;
            }
            cx += vec.x;
            cy += vec.y;
        }
        return true;
    }
    findPortalDestination(x, y, portals) {
        for (const portal of portals) {
            if (portal.entry.x === x && portal.entry.y === y) {
                return portal.exit;
            }
            if (portal.exit.x === x && portal.exit.y === y) {
                return portal.entry;
            }
        }
        return null;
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