import { ChessPiece } from '../core/Types.js';

export class ChessPieceRenderer {

  public render(
    ctx: CanvasRenderingContext2D,
    piece: ChessPiece,
    cx: number,
    cy: number,
    cellSize: number,
    scale: number = 1
  ): void {
    const s = cellSize * 0.44 * scale;
    const isWhite = piece.color === 'w';
    const fillLight = isWhite ? '#fbf1c7' : '#504945';
    const fillMid = isWhite ? '#ebdbb2' : '#32302f';
    const fillDark = isWhite ? '#bdae93' : '#1d2021';
    const strokeCol = isWhite ? '#282828' : '#d5c4a1';
    const trimCol = isWhite ? '#d79921' : '#fe8019';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.86, s * 0.72, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.6, s * 0.85);
    grad.addColorStop(0, fillLight);
    grad.addColorStop(0.55, fillMid);
    grad.addColorStop(1, fillDark);
    ctx.fillStyle = grad;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(1.4, cellSize * 0.036);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (piece.type === 'p') {
      this.drawPawn(ctx, s, trimCol);
    } else if (piece.type === 'r') {
      this.drawRook(ctx, s, trimCol);
    } else if (piece.type === 'n') {
      this.drawKnight(ctx, s, trimCol, strokeCol);
    } else if (piece.type === 'b') {
      this.drawBishop(ctx, s, trimCol, strokeCol);
    } else if (piece.type === 'q') {
      this.drawQueen(ctx, s, trimCol);
    } else {
      this.drawKing(ctx, s, trimCol);
    }
    ctx.restore();
  }

  private drawPedestal(ctx: CanvasRenderingContext2D, s: number, widthFactor: number, trimCol: string): void {
    const w = s * widthFactor;
    ctx.beginPath();
    ctx.moveTo(-w, s * 0.82);
    ctx.lineTo(w, s * 0.82);
    ctx.lineTo(w * 0.86, s * 0.62);
    ctx.lineTo(-w * 0.86, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = trimCol;
    ctx.beginPath();
    ctx.moveTo(-w * 0.78, s * 0.62);
    ctx.lineTo(w * 0.78, s * 0.62);
    ctx.stroke();
  }

  private drawPawn(ctx: CanvasRenderingContext2D, s: number, trimCol: string): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.62, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, s * 0.62);
    ctx.quadraticCurveTo(-s * 0.24, s * 0.12, -s * 0.22, -s * 0.14);
    ctx.lineTo(s * 0.22, -s * 0.14);
    ctx.quadraticCurveTo(s * 0.24, s * 0.12, s * 0.44, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.14, s * 0.32, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.46, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawRook(ctx: CanvasRenderingContext2D, s: number, trimCol: string): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.7, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, s * 0.62);
    ctx.lineTo(-s * 0.36, -s * 0.32);
    ctx.lineTo(s * 0.36, -s * 0.32);
    ctx.lineTo(s * 0.48, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.32);
    ctx.lineTo(-s * 0.52, -s * 0.74);
    ctx.lineTo(-s * 0.28, -s * 0.74);
    ctx.lineTo(-s * 0.28, -s * 0.56);
    ctx.lineTo(-s * 0.12, -s * 0.56);
    ctx.lineTo(-s * 0.12, -s * 0.74);
    ctx.lineTo(s * 0.12, -s * 0.74);
    ctx.lineTo(s * 0.12, -s * 0.56);
    ctx.lineTo(s * 0.28, -s * 0.56);
    ctx.lineTo(s * 0.28, -s * 0.74);
    ctx.lineTo(s * 0.52, -s * 0.74);
    ctx.lineTo(s * 0.52, -s * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawKnight(
    ctx: CanvasRenderingContext2D,
    s: number,
    trimCol: string,
    strokeCol: string | CanvasGradient | CanvasPattern
  ): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.7, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, s * 0.62);
    ctx.quadraticCurveTo(-s * 0.54, s * 0.05, -s * 0.26, -s * 0.48);
    ctx.lineTo(-s * 0.34, -s * 0.78);
    ctx.lineTo(-s * 0.08, -s * 0.62);
    ctx.quadraticCurveTo(s * 0.28, -s * 0.64, s * 0.52, -s * 0.22);
    ctx.lineTo(s * 0.44, -s * 0.02);
    ctx.quadraticCurveTo(s * 0.18, -s * 0.08, s * 0.06, s * 0.08);
    ctx.quadraticCurveTo(s * 0.24, s * 0.32, s * 0.44, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = strokeCol;
    ctx.beginPath();
    ctx.arc(s * 0.06, -s * 0.38, s * 0.065, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBishop(
    ctx: CanvasRenderingContext2D,
    s: number,
    trimCol: string,
    strokeCol: string | CanvasGradient | CanvasPattern
  ): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.7, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, s * 0.62);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.18, -s * 0.22, -s * 0.04);
    ctx.lineTo(s * 0.22, -s * 0.04);
    ctx.quadraticCurveTo(s * 0.34, s * 0.18, s * 0.46, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.68);
    ctx.quadraticCurveTo(-s * 0.42, -s * 0.34, -s * 0.24, -s * 0.04);
    ctx.lineTo(s * 0.24, -s * 0.04);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.34, 0, -s * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.78, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = strokeCol;
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.34);
    ctx.lineTo(s * 0.12, -s * 0.2);
    ctx.stroke();
  }

  private drawQueen(ctx: CanvasRenderingContext2D, s: number, trimCol: string): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.74, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, s * 0.62);
    ctx.lineTo(-s * 0.58, -s * 0.46);
    ctx.lineTo(-s * 0.26, -s * 0.12);
    ctx.lineTo(0, -s * 0.58);
    ctx.lineTo(s * 0.26, -s * 0.12);
    ctx.lineTo(s * 0.58, -s * 0.46);
    ctx.lineTo(s * 0.48, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const tips: [number, number][] = [
      [-s * 0.58, -s * 0.54],
      [0, -s * 0.68],
      [s * 0.58, -s * 0.54]
    ];
    ctx.fillStyle = trimCol;
    tips.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.arc(tx, ty, s * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  private drawKing(ctx: CanvasRenderingContext2D, s: number, trimCol: string): void {
    const baseStroke = ctx.strokeStyle;
    this.drawPedestal(ctx, s, 0.74, trimCol);
    ctx.strokeStyle = baseStroke;
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, s * 0.62);
    ctx.quadraticCurveTo(-s * 0.54, -s * 0.14, -s * 0.26, -s * 0.38);
    ctx.lineTo(s * 0.26, -s * 0.38);
    ctx.quadraticCurveTo(s * 0.54, -s * 0.14, s * 0.48, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.42);
    ctx.lineTo(0, -s * 0.86);
    ctx.moveTo(-s * 0.2, -s * 0.66);
    ctx.lineTo(s * 0.2, -s * 0.66);
    ctx.stroke();
  }
}
