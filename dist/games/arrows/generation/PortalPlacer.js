import { DIR_VECTORS } from '../physics/RayTracer.js';
const ALL_DIRS = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
export class PortalPlacer {
    reserve(gridSize, mask, level) {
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
    filterUsed(snakes, portals, gridSize) {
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
}
//# sourceMappingURL=PortalPlacer.js.map