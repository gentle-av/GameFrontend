export class VisionCalculator {
    createHiddenGrid(cols, rows) {
        return Array.from({ length: rows }, () => Array(cols).fill('HIDDEN'));
    }
    updateVisibility(visibility, tiles, origin, radius) {
        const rows = tiles.length;
        const cols = tiles[0]?.length ?? 0;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (visibility[y][x] === 'VISIBLE') {
                    visibility[y][x] = 'EXPLORED';
                }
            }
        }
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const dist = Math.hypot(x - origin.x, y - origin.y);
                if (dist <= radius && this.hasLineOfSight(tiles, origin.x, origin.y, x, y)) {
                    visibility[y][x] = 'VISIBLE';
                }
            }
        }
    }
    hasLineOfSight(tiles, x0, y0, x1, y1) {
        let cx = x0;
        let cy = y0;
        const dx = Math.abs(x1 - x0);
        const dy = Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx - dy;
        while (cx !== x1 || cy !== y1) {
            if ((cx !== x0 || cy !== y0) && tiles[cy][cx] === 'WALL') {
                return false;
            }
            const e2 = 2 * err;
            if (e2 > -dy) {
                err -= dy;
                cx += sx;
            }
            if (e2 < dx) {
                err += dx;
                cy += sy;
            }
        }
        return true;
    }
}
//# sourceMappingURL=VisionCalculator.js.map