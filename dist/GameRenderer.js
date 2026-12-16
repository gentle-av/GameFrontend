export class GameRenderer {
    constructor(canvas, gridSize) {
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('2D context unavailable');
        }
        this.ctx = context;
        this.gridSize = gridSize;
    }
    render(snake, food, palette) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const foodPos = food.getPosition();
        this.ctx.fillStyle = '#ef4444';
        this.ctx.fillRect(foodPos.x * this.gridSize, foodPos.y * this.gridSize, this.gridSize - 2, this.gridSize - 2);
        snake.getSegments().forEach((segment, index) => {
            this.ctx.fillStyle = index === 0 ? palette.head : palette.body;
            this.ctx.fillRect(segment.x * this.gridSize, segment.y * this.gridSize, this.gridSize - 2, this.gridSize - 2);
        });
    }
}
//# sourceMappingURL=GameRenderer.js.map