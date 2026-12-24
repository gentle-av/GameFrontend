import { ColorUtils, RgbColor } from '../../../core/utils/ColorUtils.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessPalette } from '../core/ChessTheme.js';
import {
  ChessMove,
  HintArrow,
  MoveAnimation,
  MoveQuality,
  Square
} from '../core/Types.js';
import { BoardOverlayRenderer } from './BoardOverlayRenderer.js';
import { ChessBannerState, ChessGameOverOverlay } from './ChessGameOverOverlay.js';
import { ChessPieceRenderer } from './ChessPieceRenderer.js';

export class ChessBoardRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pieceRenderer: ChessPieceRenderer;
  private overlayRenderer: BoardOverlayRenderer;
  private cellSize: number = 64;
  private boardOffset: number = 0;
  private baseDark: RgbColor = { r: 42, g: 40, b: 39 };
  private baseLight: RgbColor = { r: 94, g: 85, b: 78 };
  private gameOverOverlay: ChessGameOverOverlay = new ChessGameOverOverlay();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D context unavailable');
    }
    this.ctx = context;
    this.pieceRenderer = new ChessPieceRenderer();
    this.overlayRenderer = new BoardOverlayRenderer();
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
    flipped: boolean,
    theme: ChessPalette,
    hintArrows: HintArrow[],
    isAnalysisOrReplay: boolean,
    gameOverBanner: ChessBannerState | null,
    now: number
  ): void {
    const size = this.canvas.width;
    const off = this.boardOffset;
    const cell = this.cellSize;
    const tint = ColorUtils.hexToRgb(theme.boardTint);
    const darkCell = ColorUtils.mixRgb(this.baseDark, tint, 0.14);
    const lightCell = ColorUtils.mixRgb(this.baseLight, tint, 0.22);
    this.ctx.save();
    if (gameOverBanner && gameOverBanner.tone === 'LOSS') {
      const shakeElapsed = now - gameOverBanner.startTime;
      if (shakeElapsed >= 0 && shakeElapsed < 360) {
        const decay = 1 - shakeElapsed / 360;
        const amp = cell * 0.14 * decay;
        this.ctx.translate(
          Math.cos(shakeElapsed * 0.08) * amp,
          Math.sin(shakeElapsed * 0.11) * amp
        );
      }
    }
    this.ctx.clearRect(0, 0, size, size);
    this.ctx.fillStyle = ColorUtils.mixRgb({ r: 24, g: 26, b: 27 }, tint, 0.08);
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
          this.ctx.fillStyle = qualityHighlight ?? ColorUtils.rgba(tint, 0.3);
          this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        }
        if (checkKing && checkKing.file === file && checkKing.rank === rank) {
          const cx = x + cell / 2;
          const cy = y + cell / 2;
          const pulse = 0.85 + Math.sin(now * 0.01) * 0.15;
          const glow = this.ctx.createRadialGradient(
            cx,
            cy,
            cell * 0.06,
            cx,
            cy,
            cell * 0.54 * pulse
          );
          glow.addColorStop(0, 'rgba(251, 73, 52, 0.92)');
          glow.addColorStop(1, 'rgba(251, 73, 52, 0)');
          this.ctx.fillStyle = glow;
          this.ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    this.overlayRenderer.drawCornerMarks(this.ctx, size, off, cell, tint);
    this.overlayRenderer.drawCoordinates(this.ctx, off, cell, flipped, tint);
    this.overlayRenderer.drawLegalHints(this.ctx, legalMoves, off, cell, flipped, tint);
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    this.ctx.shadowBlur = off * 0.45;
    this.ctx.strokeStyle = isAnalysisOrReplay
      ? 'rgba(131, 165, 152, 0.75)'
      : ColorUtils.rgba(tint, 0.42);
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
        const pos = this.overlayRenderer.squareToCenter(file, rank, off, cell, flipped);
        const isSelectedPiece =
          selected !== null && selected.file === file && selected.rank === rank;
        if (isSelectedPiece) {
          this.overlayRenderer.drawSelectedPieceGlow(this.ctx, pos.x, pos.y, cell, tint, now);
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
        const capPos = this.overlayRenderer.squareToCenter(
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
      const fromPt = this.overlayRenderer.squareToCenter(
        animation.from.file,
        animation.from.rank,
        off,
        cell,
        flipped
      );
      const toPt = this.overlayRenderer.squareToCenter(
        animation.to.file,
        animation.to.rank,
        off,
        cell,
        flipped
      );
      const cx = fromPt.x + (toPt.x - fromPt.x) * ease;
      const cy = fromPt.y + (toPt.y - fromPt.y) * ease;
      const lift = 1 + Math.sin(animProgress * Math.PI) * 0.14;
      this.pieceRenderer.render(this.ctx, animation.piece, cx, cy, cell, theme, lift);
    }
    hintArrows.forEach(arrow => {
      this.overlayRenderer.drawHintArrow(this.ctx, arrow, off, cell, flipped);
    });
    this.gameOverOverlay.render(this.ctx, size, gameOverBanner, now);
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
}
