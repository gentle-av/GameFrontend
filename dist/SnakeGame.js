import { BoardGenerator } from './BoardGenerator.js';
import { Food } from './Food.js';
import { GameRenderer } from './GameRenderer.js';
import { InputController } from './InputController.js';
import { LevelManager } from './LevelManager.js';
import { Snake } from './Snake.js';
export class SnakeGame {
    constructor(canvas, scoreElement, levelElement, restartButton, dpadElement) {
        this.tileCount = 20;
        this.gridSize = 20;
        this.obstacles = [];
        this.score = 0;
        this.rafId = null;
        this.lastTickTime = 0;
        this.lastProgress = 0.5;
        this.isGameOver = false;
        this.scoreElement = scoreElement;
        this.levelElement = levelElement;
        this.restartButton = restartButton;
        this.snake = new Snake();
        this.food = new Food(this.tileCount);
        this.levelManager = new LevelManager();
        this.boardGenerator = new BoardGenerator(this.tileCount);
        this.renderer = new GameRenderer(canvas, this.gridSize);
        new InputController(direction => this.snake.setDirection(direction), dpadElement, canvas);
        this.restartButton.addEventListener('click', () => this.start());
    }
    start() {
        this.snake.reset();
        this.levelManager.reset();
        this.obstacles = this.boardGenerator.generate(this.snake.getSegments());
        this.score = 0;
        this.lastProgress = 0.5;
        this.isGameOver = false;
        this.restartButton.classList.add('hidden');
        this.food.spawn(this.snake, this.obstacles);
        this.updateHud();
        this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, false, this.levelManager.getLevel(), this.obstacles);
        this.startLoop();
    }
    startLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
        }
        this.lastTickTime = performance.now();
        this.rafId = requestAnimationFrame(now => this.frame(now));
    }
    frame(now) {
        if (this.isGameOver) {
            return;
        }
        const tickInterval = this.levelManager.getTickInterval();
        const elapsed = now - this.lastTickTime;
        if (elapsed >= tickInterval) {
            this.lastTickTime = now - (elapsed % tickInterval);
            this.tick();
            if (this.isGameOver) {
                return;
            }
        }
        this.lastProgress = (now - this.lastTickTime) / this.levelManager.getTickInterval();
        this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, false, this.levelManager.getLevel(), this.obstacles);
        this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
    }
    tick() {
        const nextHead = this.snake.getNextHead();
        const hitWall = nextHead.x < 0 ||
            nextHead.x >= this.tileCount ||
            nextHead.y < 0 ||
            nextHead.y >= this.tileCount;
        const hitObstacle = this.obstacles.some(wall => wall.x === nextHead.x && wall.y === nextHead.y);
        if (hitWall || hitObstacle || this.snake.checkSelfCollision(nextHead)) {
            this.endGame();
            return;
        }
        this.snake.move();
        const head = this.snake.getHead();
        const foodPos = this.food.getPosition();
        if (head.x === foodPos.x && head.y === foodPos.y) {
            this.handleFoodEaten();
        }
    }
    handleFoodEaten() {
        this.score += 10 * this.levelManager.getLevel();
        this.snake.grow();
        this.renderer.triggerBite();
        if (this.snake.getLength() + 1 > this.levelManager.getMaxSnakeLength()) {
            this.snake.trimToInitialLength();
            this.levelManager.nextLevel();
        }
        this.food.spawn(this.snake, this.obstacles);
        this.updateHud();
    }
    updateHud() {
        this.scoreElement.textContent = this.score.toString();
        this.levelElement.textContent = this.levelManager.getLevel().toString();
    }
    endGame() {
        this.isGameOver = true;
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        this.renderer.render(this.snake, this.food, this.levelManager.getPalette(), this.lastProgress, true, this.levelManager.getLevel(), this.obstacles);
        this.restartButton.classList.remove('hidden');
    }
}
//# sourceMappingURL=SnakeGame.js.map