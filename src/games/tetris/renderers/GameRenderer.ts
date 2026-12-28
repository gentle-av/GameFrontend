import { Board } from '../core/Board.js';
import { PIECE_PALETTES, Tetromino } from '../core/Tetromino.js';
import { ClearingLine, Point, TetrominoType } from '../core/Types.js';
import { BoardRenderer } from './BoardRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';
import { LineClearRenderer } from './LineClearRenderer.js';
import { NextPieceRenderer } from './NextPieceRenderer.js';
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
  private lineClearRenderer: LineClearRenderer;
  private nextPieceRenderer: NextPieceRenderer;
  private gameOverRenderer: GameOverRenderer;
  private dropImpactTimer: number = 0;
  private dropImpactBlocks: Point[] = [];
  private holdCanvas: HTMLCanvasElement;
  private holdCtx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, nextCanvas: HTMLCanvasElement, holdCanvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.nextCanvas = nextCanvas;
    this.holdCanvas = holdCanvas;
    const ctx = canvas.getContext('2d');
    const nextCtx = nextCanvas.getContext('2d');
    const holdCtx = holdCanvas.getContext('2d');
    if (!ctx || !nextCtx || !holdCtx) {
      throw new Error('2D context unavailable');
    }
    this.ctx = ctx;
    this.nextCtx = nextCtx;
    this.holdCtx = holdCtx;
    this.boardRenderer = new BoardRenderer();
    this.pieceRenderer = new PieceRenderer();
    this.lineClearRenderer = new LineClearRenderer(this.pieceRenderer);
    this.nextPieceRenderer = new NextPieceRenderer(this.pieceRenderer);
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
    const holdRect = this.holdCanvas.getBoundingClientRect();
    const holdDisplay = holdRect.width > 0 ? holdRect.width : 88;
    const holdPixel = Math.round(holdDisplay * dpr);
    if (this.holdCanvas.width !== holdPixel || this.holdCanvas.height !== holdPixel) {
      this.holdCanvas.width = holdPixel;
      this.holdCanvas.height = holdPixel;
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
    holdType: TetrominoType | null,
    holdLocked: boolean,
    fallProgress: number,
    rotationAngle: number,
    phase: number,
    level: number,
    score: number,
    clearingLines: ClearingLine[],
    clearProgress: number,
    deathProgress: number,
    isPaused: boolean = false,
    pauseKeyLabel: string = 'P'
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
        this.lineClearRenderer.render(this.ctx, line.y, line.cells, this.cellSize, clearProgress);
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
    } else if (isPaused) {
      this.renderPauseOverlay(pauseKeyLabel);
    }
    this.ctx.restore();
    this.nextPieceRenderer.render(this.nextCtx, this.nextCanvas.width, nextType, phase);
    this.holdCanvas.classList.toggle('is-locked', holdLocked);
    if (holdType) {
      this.nextPieceRenderer.render(this.holdCtx, this.holdCanvas.width, holdType, phase);
    } else {
      this.holdCtx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);
    }
  }

  private renderPauseOverlay(pauseKeyLabel: string): void {
    const width = this.canvas.width;
    const height = this.canvas.height;
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(12, 13, 14, 0.58)';
    this.ctx.fillRect(0, 0, width, height);
    const titleSize = Math.round(this.cellSize * 1.15);
    this.ctx.font = `900 ${titleSize}px Georgia, "Times New Roman", serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = Math.max(2, this.cellSize * 0.12);
    this.ctx.strokeStyle = '#1d2021';
    this.ctx.strokeText('ПАУЗА', width / 2, height * 0.45);
    this.ctx.fillStyle = '#fabd2f';
    this.ctx.fillText('ПАУЗА', width / 2, height * 0.45);
    const subSize = Math.round(this.cellSize * 0.48);
    this.ctx.font = `700 ${subSize}px system-ui, sans-serif`;
    this.ctx.lineWidth = Math.max(1.5, this.cellSize * 0.07);
    this.ctx.strokeText(`Нажмите ${pauseKeyLabel}, чтобы продолжить`, width / 2, height * 0.45 + titleSize * 1.05);
    this.ctx.fillStyle = '#ebdbb2';
    this.ctx.fillText(`Нажмите ${pauseKeyLabel}, чтобы продолжить`, width / 2, height * 0.45 + titleSize * 1.05);
    this.ctx.restore();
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
