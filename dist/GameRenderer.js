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
    render(snake, food, palette, progress = 1) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawFood(food.getPosition());
        const points = snake.getInterpolatedSegments(progress);
        this.drawSnakeBody(points, palette);
        if (points.length > 0) {
            this.drawSnakeHead(points[0], snake.getDirection(), palette);
        }
    }
    drawFood(foodPos) {
        const half = this.gridSize / 2;
        const cx = foodPos.x * this.gridSize + half;
        const cy = foodPos.y * this.gridSize + half;
        const radius = half - 2;
        this.ctx.fillStyle = '#ef4444';
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = '#fca5a5';
        this.ctx.beginPath();
        this.ctx.arc(cx - radius * 0.3, cy - radius * 0.3, radius * 0.25, 0, Math.PI * 2);
        this.ctx.fill();
    }
    drawSnakeBody(points, palette) {
        if (points.length === 0) {
            return;
        }
        const half = this.gridSize / 2;
        this.ctx.save();
        this.ctx.strokeStyle = palette.body;
        this.ctx.lineWidth = this.gridSize - 3;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.beginPath();
        points.forEach((point, index) => {
            const px = point.x * this.gridSize + half;
            const py = point.y * this.gridSize + half;
            if (index === 0) {
                this.ctx.moveTo(px, py);
            }
            else {
                this.ctx.lineTo(px, py);
            }
        });
        if (points.length === 1) {
            const px = points[0].x * this.gridSize + half;
            const py = points[0].y * this.gridSize + half;
            this.ctx.lineTo(px + 0.01, py);
        }
        this.ctx.stroke();
        this.ctx.restore();
    }
    drawSnakeHead(head, direction, palette) {
        const half = this.gridSize / 2;
        const cx = head.x * this.gridSize + half;
        const cy = head.y * this.gridSize + half;
        const radius = (this.gridSize - 2) / 2;
        this.ctx.fillStyle = palette.head;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        this.ctx.fill();
        const eyeOffsetForward = radius * 0.35;
        const eyeOffsetSide = radius * 0.42;
        let dx1 = 0;
        let dy1 = 0;
        let dx2 = 0;
        let dy2 = 0;
        if (direction === 'RIGHT') {
            dx1 = eyeOffsetForward;
            dy1 = -eyeOffsetSide;
            dx2 = eyeOffsetForward;
            dy2 = eyeOffsetSide;
        }
        else if (direction === 'LEFT') {
            dx1 = -eyeOffsetForward;
            dy1 = -eyeOffsetSide;
            dx2 = -eyeOffsetForward;
            dy2 = eyeOffsetSide;
        }
        else if (direction === 'UP') {
            dx1 = -eyeOffsetSide;
            dy1 = -eyeOffsetForward;
            dx2 = eyeOffsetSide;
            dy2 = -eyeOffsetForward;
        }
        else {
            dx1 = -eyeOffsetSide;
            dy1 = eyeOffsetForward;
            dx2 = eyeOffsetSide;
            dy2 = eyeOffsetForward;
        }
        this.ctx.fillStyle = '#18181b';
        this.ctx.beginPath();
        this.ctx.arc(cx + dx1, cy + dy1, 2, 0, Math.PI * 2);
        this.ctx.arc(cx + dx2, cy + dy2, 2, 0, Math.PI * 2);
        this.ctx.fill();
    }
}
//# sourceMappingURL=GameRenderer.js.map