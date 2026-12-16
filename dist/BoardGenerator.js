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