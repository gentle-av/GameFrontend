export class BoardGenerator {
    constructor(tileCount) {
        this.lastLayoutIndex = -1;
        this.tileCount = tileCount;
    }
    generate(safeSpawn) {
        const layoutCount = 6;
        let layoutIndex = this.lastLayoutIndex;
        while (layoutIndex === this.lastLayoutIndex) {
            layoutIndex = Math.floor(Math.random() * layoutCount);
        }
        this.lastLayoutIndex = layoutIndex;
        const rawWalls = this.buildLayout(layoutIndex);
        const filtered = rawWalls.filter(wall => !this.isNearSpawn(wall, safeSpawn));
        return this.ensureConnected(filtered, safeSpawn[0]);
    }
    pickWallRelocation(obstacles, snakeSegments, blockedPoints) {
        if (obstacles.length === 0 || snakeSegments.length === 0) {
            return null;
        }
        const head = snakeSegments[0];
        const occupied = new Set([
            ...obstacles.map(o => `${o.x},${o.y}`),
            ...snakeSegments.map(s => `${s.x},${s.y}`),
            ...blockedPoints.map(b => `${b.x},${b.y}`)
        ]);
        const freeCells = [];
        for (let y = 1; y < this.tileCount - 1; y++) {
            for (let x = 1; x < this.tileCount - 1; x++) {
                if (!occupied.has(`${x},${y}`) && Math.hypot(x - head.x, y - head.y) >= 5) {
                    freeCells.push({ x, y });
                }
            }
        }
        if (freeCells.length === 0) {
            return null;
        }
        const shuffledSources = [...obstacles].sort(() => Math.random() - 0.5);
        const shuffledTargets = freeCells.sort(() => Math.random() - 0.5).slice(0, 18);
        for (const from of shuffledSources) {
            for (const to of shuffledTargets) {
                const nextWalls = obstacles.map(w => (w.x === from.x && w.y === from.y ? to : w));
                if (this.isAllReachable(nextWalls, head)) {
                    return { from: { ...from }, to: { ...to } };
                }
            }
        }
        return null;
    }
    generateFeatures(level, safeSpawn, obstacles) {
        const blocked = new Set([
            ...safeSpawn.map(p => `${p.x},${p.y}`),
            ...obstacles.map(p => `${p.x},${p.y}`)
        ]);
        safeSpawn.forEach(s => {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                    blocked.add(`${s.x + dx},${s.y + dy}`);
                }
            }
        });
        const iceTiles = level >= 3 ? this.generateIcePatches(level, blocked) : [];
        iceTiles.forEach(p => blocked.add(`${p.x},${p.y}`));
        const portals = level >= 2 ? this.generatePortals(level, blocked, obstacles) : [];
        const burrows = this.generateBurrows(level, safeSpawn, blocked, obstacles);
        return { iceTiles, portals, burrows };
    }
    generateBurrows(level, safeSpawn, blocked, obstacles) {
        const count = Math.min(5, 3 + Math.floor((level - 1) / 3));
        const obstacleSet = new Set(obstacles.map(o => `${o.x},${o.y}`));
        const head = safeSpawn[0] ?? { x: 10, y: 10 };
        const burrows = [];
        for (let i = 0; i < count; i++) {
            let placed = null;
            for (let attempt = 0; attempt < 90; attempt++) {
                const x = 2 + Math.floor(Math.random() * (this.tileCount - 4));
                const y = 2 + Math.floor(Math.random() * (this.tileCount - 4));
                if (blocked.has(`${x},${y}`)) {
                    continue;
                }
                if (Math.hypot(x - head.x, y - head.y) < 7) {
                    continue;
                }
                if (burrows.some(b => Math.hypot(b.x - x, b.y - y) < 4)) {
                    continue;
                }
                const openNeighbors = [
                    { x: x + 1, y },
                    { x: x - 1, y },
                    { x, y: y + 1 },
                    { x, y: y - 1 }
                ].filter(n => n.x >= 1 &&
                    n.x < this.tileCount - 1 &&
                    n.y >= 1 &&
                    n.y < this.tileCount - 1 &&
                    !obstacleSet.has(`${n.x},${n.y}`));
                if (openNeighbors.length >= 3) {
                    placed = { x, y };
                    break;
                }
            }
            if (placed) {
                blocked.add(`${placed.x},${placed.y}`);
                burrows.push(placed);
            }
        }
        return burrows.length >= 3 ? burrows : [];
    }
    isAllReachable(walls, start) {
        const wallSet = new Set(walls.map(w => `${w.x},${w.y}`));
        const visited = new Set();
        const queue = [start];
        visited.add(`${start.x},${start.y}`);
        const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];
        while (queue.length > 0) {
            const current = queue.shift();
            for (const dir of dirs) {
                const nx = current.x + dir.x;
                const ny = current.y + dir.y;
                const key = `${nx},${ny}`;
                if (nx >= 0 &&
                    nx < this.tileCount &&
                    ny >= 0 &&
                    ny < this.tileCount &&
                    !wallSet.has(key) &&
                    !visited.has(key)) {
                    visited.add(key);
                    queue.push({ x: nx, y: ny });
                }
            }
        }
        return visited.size === this.tileCount * this.tileCount - wallSet.size;
    }
    generateIcePatches(level, blocked) {
        const patches = [];
        const patchCount = Math.min(4, 1 + Math.floor((level - 2) / 2));
        for (let i = 0; i < patchCount; i++) {
            for (let attempt = 0; attempt < 40; attempt++) {
                const horiz = Math.random() < 0.5;
                const len = 3 + Math.floor(Math.random() * 2);
                const sx = 2 + Math.floor(Math.random() * (this.tileCount - 4 - (horiz ? len : 0)));
                const sy = 2 + Math.floor(Math.random() * (this.tileCount - 4 - (horiz ? 0 : len)));
                const strip = [];
                for (let k = 0; k < len; k++) {
                    strip.push({ x: sx + (horiz ? k : 0), y: sy + (horiz ? 0 : k) });
                }
                const ok = strip.every(pt => pt.x >= 1 &&
                    pt.x < this.tileCount - 1 &&
                    pt.y >= 1 &&
                    pt.y < this.tileCount - 1 &&
                    !blocked.has(`${pt.x},${pt.y}`));
                if (ok) {
                    strip.forEach(pt => {
                        blocked.add(`${pt.x},${pt.y}`);
                        patches.push(pt);
                    });
                    break;
                }
            }
        }
        return patches;
    }
    generatePortals(level, blocked, obstacles) {
        const pairCount = level >= 5 ? 2 : 1;
        const colors = ['#83a598', '#d3869b'];
        const obstacleSet = new Set(obstacles.map(o => `${o.x},${o.y}`));
        const pairs = [];
        const pickFreeSpot = () => {
            for (let attempt = 0; attempt < 80; attempt++) {
                const x = 2 + Math.floor(Math.random() * (this.tileCount - 4));
                const y = 2 + Math.floor(Math.random() * (this.tileCount - 4));
                if (blocked.has(`${x},${y}`)) {
                    continue;
                }
                const openNeighbors = [
                    { x: x + 1, y },
                    { x: x - 1, y },
                    { x, y: y + 1 },
                    { x, y: y - 1 }
                ].filter(n => n.x >= 1 &&
                    n.x < this.tileCount - 1 &&
                    n.y >= 1 &&
                    n.y < this.tileCount - 1 &&
                    !obstacleSet.has(`${n.x},${n.y}`));
                if (openNeighbors.length >= 3) {
                    return { x, y };
                }
            }
            return null;
        };
        for (let i = 0; i < pairCount; i++) {
            const entry = pickFreeSpot();
            if (!entry) {
                break;
            }
            blocked.add(`${entry.x},${entry.y}`);
            const exit = pickFreeSpot();
            if (!exit || Math.hypot(entry.x - exit.x, entry.y - exit.y) < 5) {
                blocked.delete(`${entry.x},${entry.y}`);
                continue;
            }
            blocked.add(`${exit.x},${exit.y}`);
            pairs.push({
                id: i + 1,
                entry,
                exit,
                color: colors[i % colors.length]
            });
        }
        return pairs;
    }
    isNearSpawn(point, safeSpawn) {
        return safeSpawn.some(spawn => Math.abs(spawn.x - point.x) <= 2 && Math.abs(spawn.y - point.y) <= 1);
    }
    buildLayout(index) {
        const walls = [];
        const max = this.tileCount - 1;
        if (index === 0) {
            for (let i = 3; i <= 7; i++) {
                walls.push({ x: 5, y: i }, { x: max - 5, y: max - i });
                walls.push({ x: max - 5, y: i }, { x: 5, y: max - i });
            }
        }
        else if (index === 1) {
            for (let x = 3; x <= max - 3; x++) {
                if (x < 8 || x > 11) {
                    walls.push({ x, y: 4 }, { x, y: max - 4 });
                }
            }
            for (let y = 5; y <= 7; y++) {
                walls.push({ x: 3, y }, { x: max - 3, y: max - y });
            }
        }
        else if (index === 2) {
            for (let i = 0; i < 6; i++) {
                walls.push({ x: 3 + i, y: 3 }, { x: 3, y: 3 + i });
                walls.push({ x: max - 3 - i, y: max - 3 }, { x: max - 3, y: max - 3 - i });
            }
            for (let i = 0; i < 4; i++) {
                walls.push({ x: max - 4 - i, y: 5 }, { x: 4 + i, y: max - 5 });
            }
        }
        else if (index === 3) {
            for (let y = 2; y <= 12; y++) {
                walls.push({ x: 6, y });
            }
            for (let y = 7; y <= max - 2; y++) {
                walls.push({ x: 13, y });
            }
        }
        else if (index === 4) {
            const blocks = [
                { x: 4, y: 4 },
                { x: 14, y: 4 },
                { x: 4, y: 14 },
                { x: 14, y: 14 },
                { x: 9, y: 5 },
                { x: 9, y: 13 }
            ];
            blocks.forEach(block => {
                walls.push({ x: block.x, y: block.y }, { x: block.x + 1, y: block.y }, { x: block.x, y: block.y + 1 }, { x: block.x + 1, y: block.y + 1 });
            });
        }
        else {
            for (let x = 2; x <= 8; x++) {
                walls.push({ x, y: 6 });
            }
            for (let x = 11; x <= max - 2; x++) {
                walls.push({ x, y: 13 });
            }
            for (let y = 2; y <= 6; y++) {
                walls.push({ x: 14, y });
            }
            for (let y = 13; y <= max - 2; y++) {
                walls.push({ x: 5, y });
            }
        }
        return this.deduplicate(walls);
    }
    deduplicate(points) {
        const seen = new Set();
        const unique = [];
        points.forEach(point => {
            if (point.x >= 0 &&
                point.x < this.tileCount &&
                point.y >= 0 &&
                point.y < this.tileCount) {
                const key = `${point.x},${point.y}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    unique.push(point);
                }
            }
        });
        return unique;
    }
    ensureConnected(walls, start) {
        const wallSet = new Set(walls.map(w => `${w.x},${w.y}`));
        const visited = new Set();
        const queue = [start];
        visited.add(`${start.x},${start.y}`);
        const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];
        while (queue.length > 0) {
            const current = queue.shift();
            dirs.forEach(dir => {
                const nx = current.x + dir.x;
                const ny = current.y + dir.y;
                const key = `${nx},${ny}`;
                if (nx >= 0 &&
                    nx < this.tileCount &&
                    ny >= 0 &&
                    ny < this.tileCount &&
                    !wallSet.has(key) &&
                    !visited.has(key)) {
                    visited.add(key);
                    queue.push({ x: nx, y: ny });
                }
            });
        }
        const result = [...walls];
        for (let y = 0; y < this.tileCount; y++) {
            for (let x = 0; x < this.tileCount; x++) {
                const key = `${x},${y}`;
                if (!wallSet.has(key) && !visited.has(key)) {
                    result.push({ x, y });
                }
            }
        }
        return result;
    }
}
//# sourceMappingURL=BoardGenerator.js.map