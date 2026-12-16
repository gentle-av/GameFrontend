import { Food } from './Food.js';
import { GameRenderer } from './GameRenderer.js';
import { InputController } from './InputController.js';
import { LevelManager } from './LevelManager.js';
import { Snake } from './Snake.js';

export class SnakeGame {
  private tileCount: number = 20;
  private gridSize: number = 20;
  private snake: Snake;
  private food: Food;
  private levelManager: LevelManager;
  private renderer: GameRenderer;
  private scoreElement: HTMLElement;
  private levelElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private score: number = 0;
  private loopId: number | null = null;
  private isGameOver: boolean = false;

  constructor(
    canvas: HTMLCanvasElement,
    scoreElement: HTMLElement,
    levelElement: HTMLElement,
    restartButton: HTMLButtonElement
  ) {
    this.scoreElement = scoreElement;
    this.levelElement = levelElement;
    this.restartButton = restartButton;
    this.snake = new Snake();
    this.food = new Food(this.tileCount);
    this.levelManager = new LevelManager();
    this.renderer = new GameRenderer(canvas, this.gridSize);
    new InputController(direction => this.snake.setDirection(direction));
    this.restartButton.addEventListener('click', () => this.start());
  }

  public start(): void {
    this.snake.reset();
    this.levelManager.reset();
    this.score = 0;
    this.isGameOver = false;
    this.restartButton.classList.add('hidden');
    this.food.spawn(this.snake);
    this.updateHud();
    this.renderer.render(this.snake, this.food, this.levelManager.getPalette());
    this.restartLoop();
  }

  private restartLoop(): void {
    if (this.loopId !== null) {
      clearInterval(this.loopId);
    }
    this.loopId = window.setInterval(() => this.tick(), this.levelManager.getTickInterval());
  }

  private tick(): void {
    if (this.isGameOver) {
      return;
    }
    const nextHead = this.snake.getNextHead();
    const hitWall =
      nextHead.x < 0 ||
      nextHead.x >= this.tileCount ||
      nextHead.y < 0 ||
      nextHead.y >= this.tileCount;
    if (hitWall || this.snake.checkSelfCollision(nextHead)) {
      this.endGame();
      return;
    }
    this.snake.move();
    const head = this.snake.getHead();
    const foodPos = this.food.getPosition();
    if (head.x === foodPos.x && head.y === foodPos.y) {
      this.handleFoodEaten();
    }
    this.renderer.render(this.snake, this.food, this.levelManager.getPalette());
  }

  private handleFoodEaten(): void {
    this.score += 10 * this.levelManager.getLevel();
    this.snake.grow();
    if (this.snake.getLength() + 1 > this.levelManager.getMaxSnakeLength()) {
      this.snake.trimToInitialLength();
      this.levelManager.nextLevel();
      this.restartLoop();
    }
    this.food.spawn(this.snake);
    this.updateHud();
  }

  private updateHud(): void {
    this.scoreElement.textContent = this.score.toString();
    this.levelElement.textContent = this.levelManager.getLevel().toString();
  }

  private endGame(): void {
    this.isGameOver = true;
    if (this.loopId !== null) {
      clearInterval(this.loopId);
      this.loopId = null;
    }
    this.restartButton.classList.remove('hidden');
  }
}
