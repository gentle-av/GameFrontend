export class Food {
    constructor(tileCount) {
        this.position = { x: 0, y: 0 };
        this.tileCount = tileCount;
    }
    spawn(snake, blocked = []) {
        let candidate;
        let guard = 0;
        do {
            candidate = {
                x: Math.floor(Math.random() * this.tileCount),
                y: Math.floor(Math.random() * this.tileCount)
            };
            guard += 1;
        } while (guard < 500 &&
            (snake.occupies(candidate) ||
                blocked.some(cell => cell.x === candidate.x && cell.y === candidate.y)));
        this.position = candidate;
    }
    getPosition() {
        return this.position;
    }
}
//# sourceMappingURL=Food.js.map