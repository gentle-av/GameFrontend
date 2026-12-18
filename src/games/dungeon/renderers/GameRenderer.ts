import { DungeonWorld } from '../core/DungeonWorld.js';
import { Point } from '../core/Types.js';
import { DungeonBoardRenderer } from './DungeonBoardRenderer.js';
import { EntityRenderer } from './EntityRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';

export class GameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cols: number;
  private rows: number;
  private gridSize: number = 27;
  private boardRenderer: DungeonBoardRenderer;
  private entityRenderer: EntityRenderer;
  private gameOverRenderer: GameOverRenderer;

  constructor(canvas: HTMLCanvasElement, cols: number, rows: number) {
    this.canvas = canvas;
    this.cols = cols;
    this.rows = rows;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D context unavailable');
    }
    this.ctx = context;
    this.boardRenderer = new DungeonBoardRenderer();
    this.entityRenderer = new EntityRenderer();
    this.gameOverRenderer = new GameOverRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  private setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displayWidth = rect.width > 0 ? rect.width : 960;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(displayWidth * dpr);
    const pixelHeight = Math.round((pixelWidth * this.rows) / this.cols);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.gridSize = pixelWidth / this.cols;
  }

  public render(
    world: DungeonWorld,
    moveProgress: number,
    now: number,
    deathProgress: number,
    descentProgress: number = 0
  ): void {
    const phase = now / 1000;
    const player = world.getPlayer();
    const lunge = world.getPlayerLunge();
    const t = Math.min(1, Math.max(0, moveProgress));
    const lungeDecay = Math.sin(t * Math.PI);
    const playerVisualPos: Point = {
      x: player.prevX + (player.x - player.prevX) * t + lunge.x * lungeDecay,
      y: player.prevY + (player.y - player.prevY) * t + lunge.y * lungeDecay
    };
    const visibility = world.getVisibility();
    this.ctx.save();
    if (deathProgress > 0 && deathProgress < 0.14) {
      const intensity = (1 - deathProgress / 0.14) * this.gridSize * 0.4;
      this.ctx.translate(
        Math.cos(deathProgress * 180) * intensity,
        Math.sin(deathProgress * 230) * intensity
      );
    }
    this.boardRenderer.render(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.cols,
      this.rows,
      this.gridSize,
      world.getTiles(),
      visibility,
      playerVisualPos,
      world.getExitPos(),
      player.hasKey,
      world.getPalette(),
      phase
    );
    world.getItems().forEach(item => {
      if (visibility[item.y][item.x] === 'VISIBLE') {
        this.entityRenderer.renderItem(this.ctx, item, this.gridSize, phase);
      }
    });
    world.getEnemies().forEach(enemy => {
      if (visibility[enemy.y][enemy.x] === 'VISIBLE') {
        this.entityRenderer.renderEnemy(this.ctx, enemy, this.gridSize, moveProgress, phase);
      }
    });
    this.entityRenderer.renderProjectiles(
      this.ctx,
      world.getActiveProjectiles(now),
      this.gridSize,
      now
    );
    this.entityRenderer.renderPlayer(
      this.ctx,
      player,
      playerVisualPos,
      this.gridSize,
      phase,
      deathProgress,
      descentProgress
    );
    this.entityRenderer.renderFloatingTexts(
      this.ctx,
      world.getActiveFloatingTexts(now),
      this.gridSize,
      now
    );
    if (deathProgress > 0) {
      this.gameOverRenderer.render(
        this.ctx,
        this.canvas.width,
        this.canvas.height,
        this.gridSize,
        world.getFloor(),
        world.getScore(),
        deathProgress
      );
    }
    this.ctx.restore();
  }
}
