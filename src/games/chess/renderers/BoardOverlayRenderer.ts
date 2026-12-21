import { ColorUtils, RgbColor } from '../../../core/utils/ColorUtils.js';
import { ChessMove, HintArrow } from '../core/Types.js';

export class BoardOverlayRenderer {

  public squareToCenter(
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

  public drawCornerMarks(
    ctx: CanvasRenderingContext2D,
    size: number,
    off: number,
    cell: number,
    tint: RgbColor
  ): void {
    const arm = cell * 0.48;
    const inset = off * 0.24;
    ctx.save();
    ctx.strokeStyle = ColorUtils.rgba(tint, 0.35);
    ctx.lineWidth = Math.max(1.5, off * 0.1);
    const corners: [number, number, number, number][] = [
      [inset, inset, 1, 1],
      [size - inset, inset, -1, 1],
      [inset, size - inset, 1, -1],
      [size - inset, size - inset, -1, -1]
    ];
    corners.forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * arm);
      ctx.stroke();
    });
    ctx.restore();
  }

  public drawCoordinates(
    ctx: CanvasRenderingContext2D,
    off: number,
    cell: number,
    flipped: boolean,
    tint: RgbColor
  ): void {
    const files = 'abcdefgh';
    const fontSize = Math.max(10, Math.round(off * 0.58));
    ctx.save();
    ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
    ctx.fillStyle = ColorUtils.mixRgb({ r: 168, g: 153, b: 132 }, tint, 0.25);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const fileIdx = flipped ? 7 - i : i;
      const rankIdx = flipped ? i : 7 - i;
      const pos = off + (i + 0.5) * cell;
      ctx.fillText(files[fileIdx], pos, off + cell * 8 + off * 0.52);
      ctx.fillText((rankIdx + 1).toString(), off * 0.48, pos);
    }
    ctx.restore();
  }

  public drawLegalHints(
    ctx: CanvasRenderingContext2D,
    moves: ChessMove[],
    off: number,
    cell: number,
    flipped: boolean,
    tint: RgbColor
  ): void {
    ctx.save();
    for (const move of moves) {
      const center = this.squareToCenter(move.to.file, move.to.rank, off, cell, flipped);
      if (move.captured || move.isEnPassant) {
        ctx.strokeStyle = 'rgba(251, 73, 52, 0.84)';
        ctx.lineWidth = Math.max(2, cell * 0.08);
        ctx.beginPath();
        ctx.arc(center.x, center.y, cell * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = ColorUtils.rgba(tint, 0.78);
        ctx.beginPath();
        ctx.arc(center.x, center.y, cell * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  public drawSelectedPieceGlow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    cell: number,
    tint: RgbColor,
    now: number
  ): void {
    const pulse = 1 + Math.sin(now * 0.006) * 0.06;
    const radius = cell * 0.46 * pulse;
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, cell * 0.06, cx, cy, radius);
    glow.addColorStop(0, ColorUtils.rgba(tint, 0.75));
    glow.addColorStop(0.6, ColorUtils.rgba(tint, 0.32));
    glow.addColorStop(1, ColorUtils.rgba(tint, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  public drawHintArrow(
    ctx: CanvasRenderingContext2D,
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
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = cell * 0.15;
    ctx.fillStyle = isHistory
      ? 'rgba(254, 128, 25, 0.84)'
      : 'rgba(142, 192, 124, 0.9)';
    ctx.strokeStyle = '#1d2021';
    ctx.lineWidth = Math.max(1.5, cell * 0.03);
    ctx.beginPath();
    ctx.moveTo(cell * 0.14, -shaftWidth / 2);
    ctx.lineTo(shortenedEnd, -shaftWidth / 2);
    ctx.lineTo(shortenedEnd, -headWidth);
    ctx.lineTo(len, 0);
    ctx.lineTo(shortenedEnd, headWidth);
    ctx.lineTo(shortenedEnd, shaftWidth / 2);
    ctx.lineTo(cell * 0.14, shaftWidth / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
