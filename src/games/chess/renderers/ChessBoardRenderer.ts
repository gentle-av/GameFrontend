import { ChessRules } from '../ChessRules.js';
import {
  ChessMove,
  MoveAnimation,
  PieceColor,
  Square
} from '../core/Types.js';
import { ChessPieceRenderer } from './ChessPieceRenderer.js';

export class ChessBoardRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pieceRenderer: ChessPieceRenderer;
  private cellSize: number = 64;
  private boardOffset: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D context unavailable');
    }
    this.ctx = context;
    this.pieceRenderer = new ChessPieceRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  public setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displaySize = rect.width > 0 ? rect.width : 520;
    const dpr = window.devicePixelRatio || 1;
    const pixelSize = Math.round(displaySize * dpr);
    if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
      this.canvas.width = pixelSize;
      this.canvas.height = pixelSize;
    }
    this.boardOffset = Math.round(pixelSize * 0.042);
    this.cellSize = (pixelSize - this.boardOffset * 2) / 8;
  }

  public getSquareFromClient(clientX: number, clientY: number, flipped: boolean): Square | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const px = (clientX - rect.left) * scaleX - this.boardOffset;
    const py = (clientY - rect.top) * scaleY - this.boardOffset;
    const col = Math.floor(px / this.cellSize);
    const row = Math.floor(py / this.cellSize);
    if (col < 0 || col > 7 || row < 0 || row > 7) {
      return null;
    }
    return {
      file: flipped ? 7 - col : col,
      rank: flipped ? row : 7 - row
    };
  }

  public render(
    rules: ChessRules,
    selected: Square | null,
    legalMoves: ChessMove[],
    lastMove: ChessMove | null,
    animation: MoveAnimation | null,
    flipped: boolean,
    now: number
  ): void {
    const size = this.canvas.width;
    const off = this.boardOffset;
    const cell = this.cellSize;
    this.ctx.clearRect(0, 0, size, size);
    this.ctx.fillStyle = '#1d2021';
    this.ctx.fillRect(0, 0, size, size);
    const checkKing = rules.isInCheck(rules.getTurn())
      ? rules.getKingSquare(rules.getTurn())
      : null;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const file = flipped ? 7 - col : col;
        const rank = flipped ? row : 7 - row;
        const isLight = (file + rank) % 2 === 1;
        const x = off + col * cell;
        const y = off + row * cell;
        this.ctx.fillStyle = isLight ? '#665c54' : '#32302f';
        this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        if (
          lastMove &&
          ((lastMove.from.file === file && lastMove.from.rank === rank) ||
            (lastMove.to.file === file && lastMove.to.rank === rank))
        ) {
          this.ctx.fillStyle = 'rgba(250, 189, 47, 0.26)';
          this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        }
        if (selected && selected.file === file && selected.rank === rank) {
          this.ctx.fillStyle = 'rgba(254, 128, 25, 0.42)';
          this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        }
        if (checkKing && checkKing.file === file && checkKing.rank === rank) {
          const cx = x + cell / 2;
          const cy = y + cell / 2;
          const glow = this.ctx.createRadialGradient(cx, cy, cell * 0.08, cx, cy, cell * 0.52);
          glow.addColorStop(0, 'rgba(251, 73, 52, 0.85)');
          glow.addColorStop(1, 'rgba(251, 73, 52, 0)');
          this.ctx.fillStyle = glow;
          this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    this.drawCoordinates(off, cell, flipped);
    this.drawLegalHints(legalMoves, off, cell, flipped);
    this.ctx.strokeStyle = '#504945';
    this.ctx.lineWidth = Math.max(1.5, off * 0.14);
    this.ctx.strokeRect(off, off, cell * 8, cell * 8);
    let animProgress = 1;
    if (animation) {
      animProgress = Math.min(1, Math.max(0, (now - animation.startTime) / animation.durationMs));
    }
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        if (
          animation &&
          animProgress < 1 &&
          animation.to.file === file &&
          animation.to.rank === rank
        ) {
          continue;
        }
        const piece = rules.getPiece(file, rank);
        if (!piece) {
          continue;
        }
        const pos = this.squareToCenter(file, rank, off, cell, flipped);
        this.pieceRenderer.render(this.ctx, piece, pos.x, pos.y, cell);
      }
    }
    if (animation && animProgress < 1) {
      const ease = 1 - Math.pow(1 - animProgress, 3);
      const fromPt = this.squareToCenter(animation.from.file, animation.from.rank, off, cell, flipped);
      const toPt = this.squareToCenter(animation.to.file, animation.to.rank, off, cell, flipped);
      const cx = fromPt.x + (toPt.x - fromPt.x) * ease;
      const cy = fromPt.y + (toPt.y - fromPt.y) * ease;
      const lift = 1 + Math.sin(animProgress * Math.PI) * 0.12;
      this.pieceRenderer.render(this.ctx, animation.piece, cx, cy, cell, lift);
    }
  }

  private squareToCenter(
    file: number,
    rank: number,
    off: number,
    cell: number,
    flipped: boolean
  ): { x: number; y: number } {
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    return {
      x: off + (col + 0.5) * cell,
      y: off + (row + 0.5) * cell
    };
  }

  private drawCoordinates(off: number, cell: number, flipped: boolean): void {
    const files = 'abcdefgh';
    const fontSize = Math.max(10, Math.round(off * 0.58));
    this.ctx.save();
    this.ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
    this.ctx.fillStyle = '#a89984';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const fileIdx = flipped ? 7 - i : i;
      const rankIdx = flipped ? i : 7 - i;
      const pos = off + (i + 0.5) * cell;
      this.ctx.fillText(files[fileIdx], pos, off + cell * 8 + off * 0.52);
      this.ctx.fillText((rankIdx + 1).toString(), off * 0.48, pos);
    }
    this.ctx.restore();
  }

  private drawLegalHints(
    moves: ChessMove[],
    off: number,
    cell: number,
    flipped: boolean
  ): void {
    this.ctx.save();
    for (const move of moves) {
      const center = this.squareToCenter(move.to.file, move.to.rank, off, cell, flipped);
      if (move.captured || move.isEnPassant) {
        this.ctx.strokeStyle = 'rgba(251, 73, 52, 0.78)';
        this.ctx.lineWidth = Math.max(2, cell * 0.075);
        this.ctx.beginPath();
        this.ctx.arc(center.x, center.y, cell * 0.4, 0, Math.PI * 2);
        this.ctx.stroke();
      } else {
        this.ctx.fillStyle = 'rgba(184, 187, 38, 0.68)';
        this.ctx.beginPath();
        this.ctx.arc(center.x, center.y, cell * 0.16, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    this.ctx.restore();
  }
}
