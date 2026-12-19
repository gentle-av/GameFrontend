import { ChessRules } from '../core/ChessRules.js';
import { ChessPalette } from '../core/ChessTheme.js';
import {
  ChessMove,
  HintArrow,
  MoveAnimation,
  MoveQuality,
  Square
} from '../core/Types.js';
import { ChessPieceRenderer } from './ChessPieceRenderer.js';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class ChessBoardRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pieceRenderer: ChessPieceRenderer;
  private cellSize: number = 64;
  private boardOffset: number = 0;
  private baseDark: RgbColor = { r: 42, g: 40, b: 39 };
  private baseLight: RgbColor = { r: 94, g: 85, b: 78 };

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
    lastMoveQuality: MoveQuality | null,
    animation: MoveAnimation | null,
    jumpFlashStart: number,
    flipped: boolean,
    theme: ChessPalette,
    hintArrows: HintArrow[],
    isAnalysisOrReplay: boolean,
    now: number
  ): void {
    void jumpFlashStart;
    const size = this.canvas.width;
    const off = this.boardOffset;
    const cell = this.cellSize;
    const tint = this.hexToRgb(theme.boardTint);
    const darkCell = this.mixColors(this.baseDark, tint, 0.14);
    const lightCell = this.mixColors(this.baseLight, tint, 0.22);
    this.ctx.clearRect(0, 0, size, size);
    this.ctx.fillStyle = this.mixColors({ r: 24, g: 26, b: 27 }, tint, 0.08);
    this.ctx.fillRect(0, 0, size, size);
    const checkKing = rules.isInCheck(rules.getTurn())
      ? rules.getKingSquare(rules.getTurn())
      : null;
    const qualityHighlight = this.getMoveQualityHighlight(lastMoveQuality);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const file = flipped ? 7 - col : col;
        const rank = flipped ? row : 7 - row;
        const isLight = (file + rank) % 2 === 1;
        const x = off + col * cell;
        const y = off + row * cell;
        this.ctx.fillStyle = isLight ? lightCell : darkCell;
        this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        if (
          lastMove &&
          ((lastMove.from.file === file && lastMove.from.rank === rank) ||
            (lastMove.to.file === file && lastMove.to.rank === rank))
        ) {
          this.ctx.fillStyle = qualityHighlight ?? this.rgba(tint, 0.3);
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
    this.drawCornerMarks(size, off, cell, tint);
    this.drawCoordinates(off, cell, flipped, tint);
    this.drawLegalHints(legalMoves, off, cell, flipped, tint);
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    this.ctx.shadowBlur = off * 0.45;
    this.ctx.strokeStyle = isAnalysisOrReplay
      ? 'rgba(131, 165, 152, 0.75)'
      : this.rgba(tint, 0.42);
    this.ctx.lineWidth = Math.max(1.5, off * (isAnalysisOrReplay ? 0.2 : 0.14));
    this.ctx.strokeRect(off, off, cell * 8, cell * 8);
    this.ctx.restore();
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
        if (
          animation &&
          animProgress < 1 &&
          animation.restoredSquare &&
          animation.restoredSquare.file === file &&
          animation.restoredSquare.rank === rank
        ) {
          continue;
        }
        const piece = rules.getPiece(file, rank);
        if (!piece) {
          continue;
        }
        const pos = this.squareToCenter(file, rank, off, cell, flipped);
        const isSelectedPiece =
          selected !== null && selected.file === file && selected.rank === rank;
        if (isSelectedPiece) {
          this.drawSelectedPieceGlow(pos.x, pos.y, cell, tint, now);
        }
        this.pieceRenderer.render(
          this.ctx,
          piece,
          pos.x,
          pos.y,
          cell,
          theme,
          isSelectedPiece ? 1.12 : 1
        );
      }
    }
    if (animation && animProgress < 1) {
      if (animation.restoredPiece && animation.restoredSquare) {
        const capPos = this.squareToCenter(
          animation.restoredSquare.file,
          animation.restoredSquare.rank,
          off,
          cell,
          flipped
        );
        const popScale = 0.75 + 0.25 * animProgress;
        this.pieceRenderer.render(
          this.ctx,
          animation.restoredPiece,
          capPos.x,
          capPos.y,
          cell,
          theme,
          popScale
        );
      }
      const ease = 1 - Math.pow(1 - animProgress, 3);
      const fromPt = this.squareToCenter(animation.from.file, animation.from.rank, off, cell, flipped);
      const toPt = this.squareToCenter(animation.to.file, animation.to.rank, off, cell, flipped);
      const cx = fromPt.x + (toPt.x - fromPt.x) * ease;
      const cy = fromPt.y + (toPt.y - fromPt.y) * ease;
      const lift = 1 + Math.sin(animProgress * Math.PI) * 0.14;
      this.pieceRenderer.render(this.ctx, animation.piece, cx, cy, cell, theme, lift);
    }
    hintArrows.forEach(arrow => {
      this.drawHintArrow(arrow, off, cell, flipped);
    });
  }

  private drawSelectedPieceGlow(
    cx: number,
    cy: number,
    cell: number,
    tint: RgbColor,
    now: number
  ): void {
    const pulse = 1 + Math.sin(now * 0.006) * 0.06;
    const radius = cell * 0.46 * pulse;
    this.ctx.save();
    const glow = this.ctx.createRadialGradient(cx, cy, cell * 0.06, cx, cy, radius);
    glow.addColorStop(0, this.rgba(tint, 0.75));
    glow.addColorStop(0.6, this.rgba(tint, 0.32));
    glow.addColorStop(1, this.rgba(tint, 0));
    this.ctx.fillStyle = glow;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  private getMoveQualityHighlight(quality: MoveQuality | null): string | null {
    if (quality === 'BLUNDER') {
      return 'rgba(251, 73, 52, 0.48)';
    }
    if (quality === 'MISTAKE') {
      return 'rgba(254, 128, 25, 0.42)';
    }
    if (quality === 'INACCURACY') {
      return 'rgba(250, 189, 47, 0.34)';
    }
    if (quality === 'BEST') {
      return 'rgba(184, 187, 38, 0.38)';
    }
    return null;
  }

  private drawHintArrow(
    arrow: HintArrow,
    off: number,
    cell: number,
    flipped: boolean
  ): void {
    const start = this.squareToCenter(arrow.from.file, arrow.from.rank, off, cell, flipped);
    const end = this.squareToCenter(arrow.to.file, arrow.to.rank, off, cell, flipped);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) {
      return;
    }
    const isHistory = arrow.kind === 'HISTORY';
    const angle = Math.atan2(dy, dx);
    const headLen = cell * (isHistory ? 0.3 : 0.35);
    const headWidth = cell * (isHistory ? 0.21 : 0.25);
    const shaftWidth = cell * (isHistory ? 0.1 : 0.13);
    const shortenedEnd = len - headLen * 0.65;
    this.ctx.save();
    this.ctx.translate(start.x, start.y);
    this.ctx.rotate(angle);
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    this.ctx.shadowBlur = cell * 0.15;
    this.ctx.fillStyle = isHistory
      ? 'rgba(254, 128, 25, 0.84)'
      : 'rgba(142, 192, 124, 0.9)';
    this.ctx.strokeStyle = '#1d2021';
    this.ctx.lineWidth = Math.max(1.5, cell * 0.03);
    this.ctx.beginPath();
    this.ctx.moveTo(cell * 0.14, -shaftWidth / 2);
    this.ctx.lineTo(shortenedEnd, -shaftWidth / 2);
    this.ctx.lineTo(shortenedEnd, -headWidth);
    this.ctx.lineTo(len, 0);
    this.ctx.lineTo(shortenedEnd, headWidth);
    this.ctx.lineTo(shortenedEnd, shaftWidth / 2);
    this.ctx.lineTo(cell * 0.14, shaftWidth / 2);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawCornerMarks(size: number, off: number, cell: number, tint: RgbColor): void {
    const arm = cell * 0.48;
    const inset = off * 0.24;
    this.ctx.save();
    this.ctx.strokeStyle = this.rgba(tint, 0.35);
    this.ctx.lineWidth = Math.max(1.5, off * 0.1);
    const corners: [number, number, number, number][] = [
      [inset, inset, 1, 1],
      [size - inset, inset, -1, 1],
      [inset, size - inset, 1, -1],
      [size - inset, size - inset, -1, -1]
    ];
    corners.forEach(([x, y, dx, dy]) => {
      this.ctx.beginPath();
      this.ctx.moveTo(x + dx * arm, y);
      this.ctx.lineTo(x, y);
      this.ctx.lineTo(x, y + dy * arm);
      this.ctx.stroke();
    });
    this.ctx.restore();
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

  private drawCoordinates(off: number, cell: number, flipped: boolean, tint: RgbColor): void {
    const files = 'abcdefgh';
    const fontSize = Math.max(10, Math.round(off * 0.58));
    this.ctx.save();
    this.ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
    this.ctx.fillStyle = this.mixColors({ r: 168, g: 153, b: 132 }, tint, 0.25);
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
    flipped: boolean,
    tint: RgbColor
  ): void {
    this.ctx.save();
    for (const move of moves) {
      const center = this.squareToCenter(move.to.file, move.to.rank, off, cell, flipped);
      if (move.captured || move.isEnPassant) {
        this.ctx.strokeStyle = 'rgba(251, 73, 52, 0.84)';
        this.ctx.lineWidth = Math.max(2, cell * 0.08);
        this.ctx.beginPath();
        this.ctx.arc(center.x, center.y, cell * 0.4, 0, Math.PI * 2);
        this.ctx.stroke();
      } else {
        this.ctx.fillStyle = this.rgba(tint, 0.78);
        this.ctx.beginPath();
        this.ctx.arc(center.x, center.y, cell * 0.16, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    this.ctx.restore();
  }

  private hexToRgb(hex: string): RgbColor {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  private mixColors(base: RgbColor, tint: RgbColor, ratio: number): string {
    const r = Math.round(base.r + (tint.r - base.r) * ratio);
    const g = Math.round(base.g + (tint.g - base.g) * ratio);
    const b = Math.round(base.b + (tint.b - base.b) * ratio);
    return `rgb(${r}, ${g}, ${b})`;
  }

  private rgba(color: RgbColor, alpha: number): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
  }
}
