import { BoardGenerator } from './core/BoardGenerator.js';
import { Food } from './core/Food.js';
import { GameRenderer } from './renderers/GameRenderer.js';
import { InputController } from './input/InputController.js';
import { LevelManager } from './core/LevelManager.js';
import { Snake } from './core/Snake.js';
import { Point } from './core/Types.js';

export class SnakeGame {
  private tileCount: number = 20;
  private gridSize: number = 20;
  private snake: Snake;
  private food: Food;
  private levelManager: LevelManager;
  private boardGenerator: BoardGenerator;
  private renderer: GameRenderer;
  private scoreElement: HTMLElement;
  private bestScoreElement: HTMLElement;
  private levelElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private bestScore: number = 0;
  private obstacles: Point[] = [];
  private score: number = 0;
  private rafId: number | null = null;
  private lastTickTime: number = 0;
  private lastProgress: number = 0.5;
  private isGameOver: boolean = false;
  private deathStartTime: number = 0;
  private impactPoint: Point | null = null;
  private readonly deathDurationMs: number = 5000;
  private inputController: InputController | null = null;
  private isPaused: boolean = false;
  private onGameOverCallback?: (score: number, level: number) => void;
  private onLevelStartCallback?: (isNewRun: boolean) => void;

  constructor(
    canvas: HTMLCanvasElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    levelElement: HTMLElement,
    restartButton: HTMLButtonElement,
    initialBestScore: number = 0,
    onGameOver?: (score: number, level: number) => void,
    onLevelStart?: (isNewRun: boolean) => void
  ) {
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.levelElement = levelElement;
    this.restartButton = restartButton;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.onLevelStartCallback = onLevelStart;
    this.snake = new Snake();
    this.food = new Food(this.tileCount);
    this.levelManager = new LevelManager();
    this.boardGenerator = new BoardGenerator(this.tileCount);
    this.renderer = new GameRenderer(canvas, this.gridSize);
    this.inputController = new InputController(
      direction => {
        if (!this.isPaused)
          this.snake.setDirection(direction);
      },
      canvas,
      () => {
        if (!this.isPaused && this.isGameOver) {
          this.start();
        }
      }
    );
    this.restartButton.addEventListener('click', () => this.start());
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.bestScoreElement.textContent = this.bestScore.toString();
  }

  public setPaused(paused: boolean): void {
    if (this.isPaused === paused) {
      return;
    }
    this.isPaused = paused;
    if (!paused && !this.isGameOver) {
      this.lastTickTime = performance.now() - this.lastProgress * this.levelManager.getTickInterval();
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputController?.destroy();
  }

  public start(): void {
    this.isPaused = false;
    this.snake.reset();
    this.levelManager.reset();
    this.obstacles = this.boardGenerator.generate(this.snake.getSegments());
    this.score = 0;
    this.lastProgress = 0.5;
    this.isGameOver = false;
    this.deathStartTime = 0;
    this.impactPoint = null;
    this.restartButton.classList.add('hidden');
    this.food.spawn(this.snake, this.obstacles);
    this.updateHud();
    this.onLevelStartCallback?.(true);
    this.renderer.render(
      this.snake,
      this.food,
      this.levelManager.getPalette(),
      this.lastProgress,
      0,
      this.levelManager.getLevel(),
      this.obstacles,
      null,
      this.score
    );
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.lastTickTime = performance.now();
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }

  private frame(now: number): void {
    if (this.isGameOver) {
      const deathElapsed = now - this.deathStartTime;
      const deathProgress = Math.min(1, Math.max(0, deathElapsed / this.deathDurationMs));
      this.renderer.render(
        this.snake,
        this.food,
        this.levelManager.getPalette(),
        this.lastProgress,
        deathProgress,
        this.levelManager.getLevel(),
        this.obstacles,
        this.impactPoint,
        this.score
      );
      if (deathProgress < 1) {
        this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      } else {
        this.rafId = null;
      }
      return;
    }
    if (this.isPaused) {
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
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
    this.renderer.render(
      this.snake,
      this.food,
      this.levelManager.getPalette(),
      this.lastProgress,
      0,
      this.levelManager.getLevel(),
      this.obstacles,
      null,
      this.score
    );
    this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
  }

  private tick(): void {
    const nextHead = this.snake.getNextHead();
    const hitWall =
      nextHead.x < 0 ||
      nextHead.x >= this.tileCount ||
      nextHead.y < 0 ||
      nextHead.y >= this.tileCount;
    const hitObstacle = this.obstacles.some(
      wall => wall.x === nextHead.x && wall.y === nextHead.y
    );
    if (hitWall || hitObstacle || this.snake.checkSelfCollision(nextHead)) {
      this.endGame(nextHead);
      return;
    }
    this.snake.move();
    const head = this.snake.getHead();
    const foodPos = this.food.getPosition();
    if (head.x === foodPos.x && head.y === foodPos.y) {
      this.handleFoodEaten();
    }
  }

  private handleFoodEaten(): void {
    this.score += 10 * this.levelManager.getLevel();
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.snake.grow();
    this.renderer.triggerBite();
    if (this.snake.getLength() + 1 > this.levelManager.getMaxSnakeLength()) {
      this.snake.trimToInitialLength();
      this.levelManager.nextLevel();
      this.onLevelStartCallback?.(false);
    }
    this.food.spawn(this.snake, this.obstacles);
    this.updateHud();
  }

  private updateHud(): void {
    this.scoreElement.textContent = this.score.toString();
    this.bestScoreElement.textContent = this.bestScore.toString();
    this.levelElement.textContent = this.levelManager.getLevel().toString();
  }

  private endGame(collisionTarget: Point): void {
    this.isGameOver = true;
    this.deathStartTime = performance.now();
    const head = this.snake.getHead();
    this.impactPoint = {
      x: (head.x + collisionTarget.x) / 2,
      y: (head.y + collisionTarget.y) / 2
    };
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([45, 30, 80]);
    }
    this.restartButton.classList.remove('hidden');
    this.onGameOverCallback?.(this.score, this.levelManager.getLevel());
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }
}
