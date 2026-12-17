export class LevelManager {
    constructor() {
        this.level = 1;
        this.lines = 0;
        this.bag = [];
    }
    reset() {
        this.level = 1;
        this.lines = 0;
        this.bag = [];
    }
    addClearedLines(count) {
        if (count <= 0) {
            return 0;
        }
        const basePoints = [0, 100, 300, 500, 800];
        const gained = (basePoints[count] ?? 800) * this.level;
        this.lines += count;
        this.level = Math.floor(this.lines / 10) + 1;
        return gained;
    }
    getLevel() {
        return this.level;
    }
    getLines() {
        return this.lines;
    }
    getDropInterval() {
        const speed = Math.min(18, 1.45 + (this.level - 1) * 0.65);
        return 1000 / speed;
    }
    nextPieceType() {
        if (this.bag.length === 0) {
            this.refillBag();
        }
        return this.bag.pop();
    }
    refillBag() {
        const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
        for (let i = types.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const temp = types[i];
            types[i] = types[j];
            types[j] = temp;
        }
        this.bag = types;
    }
}
//# sourceMappingURL=LevelManager.js.map