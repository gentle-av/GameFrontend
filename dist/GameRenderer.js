import { BoardRenderer } from './BoardRenderer.js';
import { FoodRenderer } from './FoodRenderer.js';
import { SnakeBodyRenderer } from './SnakeBodyRenderer.js';
import { SnakeHeadRenderer } from './SnakeHeadRenderer.js';
export class GameRenderer {
    constructor(canvas, gridSize) {
        this.logicalSize = 400;
        this.biteTimer = 0;
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('2D context unavailable');
        }
        this.ctx = context;
        this.gridSize = gridSize;
        this.tileCount = Math.round(this.logicalSize / gridSize);
        this.boardRenderer = new BoardRenderer();
        this.foodRenderer = new FoodRenderer();
        this.bodyRenderer = new SnakeBodyRenderer();
        this.headRenderer = new SnakeHeadRenderer();
        this.setupResolution();
        window.addEventListener('resize', () => this.setupResolution());
    }
    setupResolution() {
        const rect = this.canvas.getBoundingClientRect();
        const displaySize = rect.width > 0 ? rect.width : this.logicalSize;
        const dpr = window.devicePixelRatio || 1;
        const pixelSize = Math.round(displaySize * dpr);
        if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
            this.canvas.width = pixelSize;
            this.canvas.height = pixelSize;
        }
        this.gridSize = pixelSize / this.tileCount;
    }
    triggerBite() {
        this.biteTimer = 1;
    }
    render(snake, food, palette, progress = 1, isGameOver = false, level = 1, obstacles = []) {
        const visualLength = snake.getVisualLength(progress);
        this.boardRenderer.render(this.ctx, this.canvas.width, this.tileCount, this.gridSize, palette, level, visualLength, obstacles);
        const foodPos = food.getPosition();
        const phase = snake.getStepCount() + progress;
        this.foodRenderer.render(this.ctx, foodPos, this.gridSize, phase);
        const points = snake.getInterpolatedSegments(progress);
        this.bodyRenderer.render(this.ctx, points, palette, this.gridSize, phase, visualLength);
        if (points.length > 0) {
            const mouthOpen = isGameOver ? 0.15 : this.calculateMouthOpenness(points[0], foodPos);
            this.headRenderer.render(this.ctx, points[0], snake.getDirection(), palette, this.gridSize, mouthOpen, phase, isGameOver, visualLength);
        }
        if (this.biteTimer > 0 && !isGameOver) {
            this.biteTimer = Math.max(0, this.biteTimer - 0.08);
        }
    }
    calculateMouthOpenness(head, foodPos) {
        const distance = Math.hypot(head.x - foodPos.x, head.y - foodPos.y);
        const proximityOpen = distance < 2.8 ? Math.max(0, 1 - distance / 2.8) : 0;
        const chompPhase = this.biteTimer > 0 ? Math.sin(this.biteTimer * Math.PI) : 0;
        return Math.min(1, Math.max(proximityOpen, chompPhase));
    }
}
//# sourceMappingURL=GameRenderer.js.map