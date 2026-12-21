export class Board {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.grid = [];
        this.reset();
    }
    reset() {
        this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    }
    getGrid() {
        return this.grid;
    }
    isValidPosition(piece, offsetX = 0, offsetY = 0, rotationOverride) {
        const blocks = piece.getBlocks(offsetX, offsetY, rotationOverride);
        return blocks.every(block => {
            if (block.x < 0 || block.x >= this.cols || block.y >= this.rows) {
                return false;
            }
            if (block.y < 0) {
                return true;
            }
            return this.grid[block.y][block.x] === null;
        });
    }
    getGhostY(piece) {
        let drop = 0;
        while (this.isValidPosition(piece, 0, drop + 1)) {
            drop += 1;
        }
        return piece.y + drop;
    }
    lockPiece(piece) {
        const locked = [];
        piece.getBlocks().forEach(block => {
            if (block.y >= 0 && block.y < this.rows && block.x >= 0 && block.x < this.cols) {
                this.grid[block.y][block.x] = piece.type;
                locked.push({ x: block.x, y: block.y });
            }
        });
        return locked;
    }
    findFullLines() {
        const full = [];
        for (let y = 0; y < this.rows; y++) {
            if (this.grid[y].every(cell => cell !== null)) {
                full.push({ y, cells: [...this.grid[y]] });
            }
        }
        return full;
    }
    removeLines(lineIndices) {
        const toRemove = new Set(lineIndices);
        const remaining = this.grid.filter((_, y) => !toRemove.has(y));
        const emptyRows = Array.from({ length: toRemove.size }, () => Array(this.cols).fill(null));
        this.grid = [...emptyRows, ...remaining];
    }
}
//# sourceMappingURL=Board.js.map