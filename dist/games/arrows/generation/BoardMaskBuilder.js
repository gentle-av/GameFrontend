export class BoardMaskBuilder {
    build(gridSize, level) {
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
}
//# sourceMappingURL=BoardMaskBuilder.js.map