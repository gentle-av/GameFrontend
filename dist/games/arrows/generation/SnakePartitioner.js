import { DIR_VECTORS } from '../physics/RayTracer.js';
const ALL_DIRS = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
export class SnakePartitioner {
    partition(gridSize, mask, level, preOccupied, portals) {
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
                        const path = this.growFromSeed([head, neck], gridSize, mask, used, maxLen);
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
            const path = this.growFromSeed([startCell], gridSize, mask, used, maxLen);
            if (path.length >= 2) {
                snakes.push(path);
            }
            else {
                this.attachOrphanCell(startCell, snakes);
            }
        }
        return snakes;
    }
    growFromSeed(seed, gridSize, mask, used, maxLen) {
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
}
//# sourceMappingURL=SnakePartitioner.js.map