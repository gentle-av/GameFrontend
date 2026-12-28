import { DungeonWorld } from '../core/DungeonWorld.js';
import { Point } from '../core/Types.js';
import { DungeonBoardRenderer } from './DungeonBoardRenderer.js';
import { EffectsRenderer } from './EffectsRenderer.js';
import { EnemyRenderer } from './EnemyRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';
import { ItemRenderer } from './ItemRenderer.js';
import { PlayerRenderer } from './PlayerRenderer.js';
import { RoomEventRenderer } from './RoomEventRenderer.js';

export class GameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cols: number;
  private rows: number;
  private gridSize: number = 27;
  private userZoom: number;
  private smoothZoom: number;
  private readonly minZoom: number = 1.0;
  private readonly maxZoom: number = 3.2;
  private boardRenderer: DungeonBoardRenderer;
  private playerRenderer: PlayerRenderer;
  private enemyRenderer: EnemyRenderer;
  private itemRenderer: ItemRenderer;
  private roomEventRenderer: RoomEventRenderer;
  private effectsRenderer: EffectsRenderer;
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
    this.userZoom = this.getDefaultZoom();
    this.smoothZoom = this.userZoom;
    this.boardRenderer = new DungeonBoardRenderer();
    this.playerRenderer = new PlayerRenderer();
    this.enemyRenderer = new EnemyRenderer();
    this.itemRenderer = new ItemRenderer();
    this.roomEventRenderer = new RoomEventRenderer();
    this.effectsRenderer = new EffectsRenderer();
    this.gameOverRenderer = new GameOverRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  private getDefaultZoom(): number {
    const isMobileViewport = window.innerWidth <= 920 || window.innerHeight <= 540;
    return isMobileViewport ? 2.2 : 1.35;
  }

  public adjustZoom(factor: number, reset: boolean = false): void {
    if (reset) {
      this.userZoom = this.getDefaultZoom();
      return;
    }
    this.userZoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.userZoom * factor));
  }

  private setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displayWidth = rect.width > 0 ? rect.width : 960;
    const displayHeight =
      rect.height > 0 ? rect.height : Math.round((displayWidth * this.rows) / this.cols);
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(displayWidth * dpr);
    const pixelHeight = Math.round(displayHeight * dpr);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
  }

  private getCameraTransform(playerVisualPos: Point): {
    offsetX: number;
    offsetY: number;
    worldWidth: number;
    worldHeight: number;
  } {
    this.smoothZoom += (this.userZoom - this.smoothZoom) * 0.25;
    if (Math.abs(this.userZoom - this.smoothZoom) < 0.002) {
      this.smoothZoom = this.userZoom;
    }
    const viewW = this.canvas.width;
    const viewH = this.canvas.height;
    const baseTileSize = Math.min(viewW / this.cols, viewH / this.rows);
    this.gridSize = baseTileSize * this.smoothZoom;
    const worldWidth = this.cols * this.gridSize;
    const worldHeight = this.rows * this.gridSize;
    const focusX = (playerVisualPos.x + 0.5) * this.gridSize;
    const focusY = (playerVisualPos.y + 0.5) * this.gridSize;
    const offsetX =
      worldWidth <= viewW
        ? (viewW - worldWidth) / 2
        : Math.min(0, Math.max(viewW - worldWidth, viewW / 2 - focusX));
    const offsetY =
      worldHeight <= viewH
        ? (viewH - worldHeight) / 2
        : Math.min(0, Math.max(viewH - worldHeight, viewH / 2 - focusY));
    return {
      offsetX,
      offsetY,
      worldWidth,
      worldHeight
    };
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
    const camera = this.getCameraTransform(playerVisualPos);
    const visibility = world.getVisibility();
    const basePower = player.atk + player.def;
    const playerPower = player.heroClass === 'DWARF' ? basePower * 2 : basePower;
    const hasGateKey = player.gateKeys > 0;
    this.ctx.save();
    this.ctx.fillStyle = '#141617';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (deathProgress > 0 && deathProgress < 0.14) {
      const intensity = (1 - deathProgress / 0.14) * this.gridSize * 0.4;
      this.ctx.translate(
        Math.cos(deathProgress * 180) * intensity,
        Math.sin(deathProgress * 230) * intensity
      );
    }
    this.ctx.save();
    this.ctx.translate(camera.offsetX, camera.offsetY);
    this.boardRenderer.render(
      this.ctx,
      camera.worldWidth,
      camera.worldHeight,
      this.cols,
      this.rows,
      this.gridSize,
      world.getTiles(),
      visibility,
      playerVisualPos,
      player.visionRadius,
      world.getExitPos(),
      player.hasKey,
      world.getPalette(),
      phase
    );
    world.getTraps().forEach(trap => {
      if (visibility[trap.y][trap.x] !== 'HIDDEN') {
        this.itemRenderer.renderTrap(this.ctx, trap, this.gridSize, phase);
      }
    });
    world.getAltars().forEach(altar => {
      if (visibility[altar.y][altar.x] !== 'HIDDEN') {
        this.roomEventRenderer.renderAltar(this.ctx, altar, this.gridSize, phase);
      }
    });
    world.getRunePuzzles().forEach(puzzle => {
      const anyVisible = puzzle.runes.some(r => visibility[r.y][r.x] !== 'HIDDEN');
      if (anyVisible) {
        this.roomEventRenderer.renderRunePuzzle(this.ctx, puzzle, this.gridSize, now);
      }
    });
    world.getArenaTotems().forEach(totem => {
      if (visibility[totem.y][totem.x] !== 'HIDDEN') {
        this.roomEventRenderer.renderArenaTotem(this.ctx, totem, this.gridSize, phase);
      }
    });
    world.getCrystals().forEach(crystal => {
      if (!crystal.broken && visibility[crystal.y][crystal.x] !== 'HIDDEN') {
        this.roomEventRenderer.renderCrystal(this.ctx, crystal, this.gridSize, phase);
      }
    });
    world.getCrates().forEach(crate => {
      if (visibility[crate.y][crate.x] !== 'HIDDEN') {
        this.itemRenderer.renderCrate(this.ctx, crate, this.gridSize, playerPower, phase);
      }
    });
    world.getRubble().forEach(r => {
      if (visibility[r.y][r.x] !== 'HIDDEN') {
        this.itemRenderer.renderRubble(this.ctx, r, this.gridSize, playerPower);
      }
    });
    world.getGates().forEach(g => {
      if (!g.isOpen && visibility[g.y][g.x] !== 'HIDDEN') {
        this.itemRenderer.renderGate(this.ctx, g, this.gridSize, hasGateKey);
      }
    });
    world.getItems().forEach(item => {
      if (visibility[item.y][item.x] === 'VISIBLE') {
        this.itemRenderer.render(this.ctx, item, this.gridSize, phase);
      }
    });
    world.getEnemies().forEach(enemy => {
      if (visibility[enemy.y][enemy.x] === 'VISIBLE') {
        this.enemyRenderer.render(this.ctx, enemy, this.gridSize, moveProgress, phase);
      }
    });
    this.effectsRenderer.renderProjectiles(
      this.ctx,
      world.getActiveProjectiles(now),
      this.gridSize,
      now
    );
    this.playerRenderer.render(
      this.ctx,
      player,
      playerVisualPos,
      this.gridSize,
      phase,
      deathProgress,
      descentProgress
    );
    this.effectsRenderer.renderFloatingTexts(
      this.ctx,
      world.getActiveFloatingTexts(now),
      this.gridSize,
      now
    );
    this.ctx.restore();
    this.ctx.restore();
  }
}
