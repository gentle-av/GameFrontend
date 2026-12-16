export class Food {
    constructor(tileCount) {
        this.position = { x: 0, y: 0 };
        this.tileCount = tileCount;
    }
    spawn(snake, obstacles = []) {
        let candidate;
        do {
            candidate = {
                x: Math.floor(Math.random() * this.tileCount),
                y: Math.floor(Math.random() * this.tileCount)
            };
        } while (snake.occupies(candidate) ||
            obstacles.some(wall => wall.x === candidate.x && wall.y === candidate.y));
        this.position = candidate;
    }
    getPosition() {
        return this.position;
    }
}
//# sourceMappingURL=Food.js.map