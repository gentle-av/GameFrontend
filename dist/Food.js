export class Food {
    constructor(tileCount) {
        this.position = { x: 0, y: 0 };
        this.tileCount = tileCount;
    }
    spawn(snake) {
        let candidate;
        do {
            candidate = {
                x: Math.floor(Math.random() * this.tileCount),
                y: Math.floor(Math.random() * this.tileCount)
            };
        } while (snake.occupies(candidate));
        this.position = candidate;
    }
    getPosition() {
        return this.position;
    }
}
//# sourceMappingURL=Food.js.map