import { DungeonWorld } from '../core/DungeonWorld.js';
import { Point } from '../core/Types.js';
import { DungeonBoardRenderer } from './DungeonBoardRenderer.js';
import { EntityRenderer } from './EntityRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';

export class GameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tileCount: number;
  private gridSize: number = 27;
  private boardRenderer: DungeonBoardRenderer;
  private entityRenderer: EntityRenderer;
  private gameOverRenderer: GameOverRenderer;
  constructor(canvas: HTMLCanvasElement, tileCount: number) {
    this.canvas = canvas;
    this.tileCount = tileCount;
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
    const displaySize = rect.width > 0 ? rect.width : 540;
    const dpr = window.devicePixelRatio || 1;
    const pixelSize = Math.round(displaySize * dpr);
    if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
      this.canvas.width = pixelSize;
      this.canvas.height = pixelSize;
    }
    this.gridSize = pixelSize / this.tileCount;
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
      this.tileCount,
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
        this.gridSize,
        world.getFloor(),
        world.getScore(),
        deathProgress
      );
    }
    this.ctx.restore();
  }
}
