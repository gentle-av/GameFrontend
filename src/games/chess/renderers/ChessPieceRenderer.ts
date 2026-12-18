import { ChessPalette } from '../core/ChessTheme.js';
import { ChessPiece } from '../core/Types.js';
import { ChessPieceGeometry, PieceRenderStyle } from './ChessPieceGeometry.js';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class ChessPieceRenderer {
  private geometry: ChessPieceGeometry = new ChessPieceGeometry();

  public render(
    ctx: CanvasRenderingContext2D,
    piece: ChessPiece,
    cx: number,
    cy: number,
    cellSize: number,
    theme: ChessPalette,
    scale: number = 1
  ): void {
    const s = cellSize * 0.45 * scale;
    const isWhite = piece.color === 'w';
    const style = this.buildStyle(isWhite, theme);
    const fill = this.createFill(ctx, s, style);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.87, s * 0.78, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, cellSize * 0.036);
    if (piece.type === 'p') {
      this.geometry.drawPawn(ctx, s, style, fill);
    } else if (piece.type === 'r') {
      this.geometry.drawRook(ctx, s, style, fill);
    } else if (piece.type === 'n') {
      this.geometry.drawKnight(ctx, s, style, fill);
    } else if (piece.type === 'b') {
      this.geometry.drawBishop(ctx, s, style, fill);
    } else if (piece.type === 'q') {
      this.geometry.drawQueen(ctx, s, style, fill);
    } else {
      this.geometry.drawKing(ctx, s, style, fill);
    }
    ctx.restore();
  }

  private buildStyle(isWhite: boolean, theme: ChessPalette): PieceRenderStyle {
    if (isWhite) {
      return {
        bodyLight: '#fffdf5',
        bodyMain: this.mixHex('#fbf1c7', theme.whiteGlow, 0.1),
        bodyDark: this.mixHex('#d5c4a1', theme.whiteTrim, 0.18),
        outline: '#181818',
        innerDetail: '#181818',
        accentTrim: theme.whiteTrim
      };
    }
    return {
      bodyLight: this.mixHex('#3c3836', theme.blackTint, 0.42),
      bodyMain: this.mixHex('#1d2021', theme.blackTint, 0.48),
      bodyDark: '#0f1011',
      outline: '#121314',
      innerDetail: this.mixHex('#ebdbb2', theme.blackRim, 0.22),
      accentTrim: theme.blackTrim
    };
  }

  private createFill(
    ctx: CanvasRenderingContext2D,
    s: number,
    style: PieceRenderStyle
  ): CanvasGradient {
    const grad = ctx.createLinearGradient(-s * 0.65, -s * 0.65, s * 0.7, s * 0.85);
    grad.addColorStop(0, style.bodyLight);
    grad.addColorStop(0.55, style.bodyMain);
    grad.addColorStop(1, style.bodyDark);
    return grad;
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

  private mixHex(baseHex: string, tintHex: string, ratio: number): string {
    const base = this.hexToRgb(baseHex);
    const tint = this.hexToRgb(tintHex);
    const r = Math.round(base.r + (tint.r - base.r) * ratio);
    const g = Math.round(base.g + (tint.g - base.g) * ratio);
    const b = Math.round(base.b + (tint.b - base.b) * ratio);
    return `rgb(${r}, ${g}, ${b})`;
  }
}
