import { Board } from '../core/Board.js';
import { PIECE_PALETTES, Tetromino } from '../core/Tetromino.js';
import { ClearingLine, Point, TetrominoType } from '../core/Types.js';
import { BoardRenderer } from './BoardRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';
import { PieceRenderer } from './PieceRenderer.js';

export class GameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private nextCanvas: HTMLCanvasElement;
  private nextCtx: CanvasRenderingContext2D;
  private cols: number = 10;
  private rows: number = 20;
  private cellSize: number = 28;
  private boardRenderer: BoardRenderer;
  private pieceRenderer: PieceRenderer;
  private gameOverRenderer: GameOverRenderer;
  private dropImpactTimer: number = 0;
  private dropImpactBlocks: Point[] = [];

  constructor(canvas: HTMLCanvasElement, nextCanvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.nextCanvas = nextCanvas;
    const ctx = canvas.getContext('2d');
    const nextCtx = nextCanvas.getContext('2d');
    if (!ctx || !nextCtx) {
      throw new Error('2D context unavailable');
    }
    this.ctx = ctx;
    this.nextCtx = nextCtx;
    this.boardRenderer = new BoardRenderer();
    this.pieceRenderer = new PieceRenderer();
    this.gameOverRenderer = new GameOverRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  private setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displayWidth = rect.width > 0 ? rect.width : 280;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(displayWidth * dpr);
    const pixelHeight = pixelWidth * 2;
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.cellSize = pixelWidth / this.cols;
    const nextRect = this.nextCanvas.getBoundingClientRect();
    const nextDisplay = nextRect.width > 0 ? nextRect.width : 88;
    const nextPixel = Math.round(nextDisplay * dpr);
    if (this.nextCanvas.width !== nextPixel || this.nextCanvas.height !== nextPixel) {
      this.nextCanvas.width = nextPixel;
      this.nextCanvas.height = nextPixel;
    }
  }

  public triggerHardDropImpact(blocks: Point[]): void {
    this.dropImpactTimer = 1;
    this.dropImpactBlocks = blocks.map(b => ({ ...b }));
  }

  public render(
    board: Board,
    activePiece: Tetromino | null,
    nextType: TetrominoType,
    fallProgress: number,
    rotationAngle: number,
    phase: number,
    level: number,
    score: number,
    clearingLines: ClearingLine[],
    clearProgress: number,
    deathProgress: number
  ): void {
    const isDead = deathProgress > 0;
    const activePalette = activePiece ? PIECE_PALETTES[activePiece.type] : null;
    this.ctx.save();
    this.applyImpactShake(deathProgress, isDead);
    this.boardRenderer.render(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.cols,
      this.rows,
      this.cellSize,
      level,
      activePalette
    );
    this.renderLockedGrid(board, phase, deathProgress);
    if (clearingLines.length > 0) {
      clearingLines.forEach(line => {
        this.pieceRenderer.renderLineClearWave(this.ctx, line.y, line.cells, this.cellSize, clearProgress);
      });
    }
    if (activePiece && !isDead && clearingLines.length === 0) {
      const canFallFurther = board.isValidPosition(activePiece, 0, 1);
      const smoothY = canFallFurther ? Math.min(1, Math.max(0, fallProgress)) : 0;
      const interpolatedBlocks = activePiece.getBlocks(0, smoothY);
      const pivot = activePiece.getPivotOffset();
      const pivotPxX = (activePiece.x + pivot.x) * this.cellSize;
      const pivotPxY = (activePiece.y + smoothY + pivot.y) * this.cellSize;
      this.ctx.save();
      if (Math.abs(rotationAngle) > 0.001) {
        this.ctx.translate(pivotPxX, pivotPxY);
        this.ctx.rotate(rotationAngle);
        this.ctx.translate(-pivotPxX, -pivotPxY);
      }
      this.pieceRenderer.renderPieceBlocks(
        this.ctx,
        interpolatedBlocks,
        activePiece.type,
        this.cellSize,
        phase,
        1.15,
        0,
        true
      );
      this.ctx.restore();
    }
    if (this.dropImpactTimer > 0) {
      this.renderDropImpact();
      this.dropImpactTimer = Math.max(0, this.dropImpactTimer - 0.08);
    }
    if (isDead) {
      this.gameOverRenderer.render(
        this.ctx,
        this.canvas.width,
        this.canvas.height,
        this.cellSize,
        score,
        deathProgress
      );
    }
    this.ctx.restore();
    this.renderNextPreview(nextType, phase);
  }

  private renderLockedGrid(board: Board, phase: number, deathProgress: number): void {
    const grid = board.getGrid();
    const byType = new Map<TetrominoType, Point[]>();
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const cell = grid[y][x];
        if (cell) {
          const list = byType.get(cell) ?? [];
          list.push({ x, y });
          byType.set(cell, list);
        }
      }
    }
    byType.forEach((blocks, type) => {
      this.pieceRenderer.renderPieceBlocks(
        this.ctx,
        blocks,
        type,
        this.cellSize,
        phase,
        0.55,
        deathProgress,
        true
      );
    });
  }

  private renderNextPreview(type: TetrominoType, phase: number): void {
    const size = this.nextCanvas.width;
    this.nextCtx.clearRect(0, 0, size, size);
    const previewCell = size / 4.6;
    const temp = new Tetromino(type, 0, 0);
    const blocks = temp.getLocalBlocks();
    const minX = Math.min(...blocks.map(b => b.x));
    const maxX = Math.max(...blocks.map(b => b.x));
    const minY = Math.min(...blocks.map(b => b.y));
    const maxY = Math.max(...blocks.map(b => b.y));
    const spanX = maxX - minX + 1;
    const spanY = maxY - minY + 1;
    const offsetX = (4.6 - spanX) / 2 - minX;
    const offsetY = (4.6 - spanY) / 2 - minY;
    const centered = blocks.map(b => ({ x: b.x + offsetX, y: b.y + offsetY }));
    this.pieceRenderer.renderPieceBlocks(
      this.nextCtx,
      centered,
      type,
      previewCell,
      phase,
      1.1,
      0,
      true
    );
  }

  private applyImpactShake(deathProgress: number, isDead: boolean): void {
    if (isDead && deathProgress < 0.16) {
      const intensity = (1 - deathProgress / 0.16) * this.cellSize * 0.35;
      const angle = deathProgress * 190;
      this.ctx.translate(Math.cos(angle) * intensity, Math.sin(angle * 1.3) * intensity);
      return;
    }
    if (this.dropImpactTimer > 0.4) {
      const t = (this.dropImpactTimer - 0.4) / 0.6;
      this.ctx.translate(0, Math.sin(t * Math.PI) * this.cellSize * 0.14);
    }
  }

  private renderDropImpact(): void {
    const alpha = this.dropImpactTimer * 0.45;
    this.ctx.save();
    this.ctx.fillStyle = `rgba(251, 241, 199, ${alpha})`;
    this.dropImpactBlocks.forEach(block => {
      const expand = (1 - this.dropImpactTimer) * this.cellSize * 0.35;
      this.ctx.fillRect(
        block.x * this.cellSize - expand / 2,
        (block.y + 0.85) * this.cellSize,
        this.cellSize + expand,
        this.cellSize * 0.18
      );
    });
    this.ctx.restore();
  }
}
