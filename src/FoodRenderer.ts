import { Point } from './Types.js';

export class FoodRenderer {

  public render(ctx: CanvasRenderingContext2D, foodPos: Point, gridSize: number, phase: number): void {
    const half = gridSize / 2;
    const cx = foodPos.x * gridSize + half;
    const cy = foodPos.y * gridSize + half;
    const pulse = 1 + Math.sin(phase * 1.8) * 0.06;
    const radius = (half - gridSize * 0.11) * pulse;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 12, 0.45)';
    ctx.beginPath();
    ctx.ellipse(
      cx + gridSize * 0.06,
      cy + radius * 0.85,
      radius * 0.82,
      radius * 0.35,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.fillStyle = '#cc241d';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb4934';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.3, cy - radius * 0.3, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#98971a';
    ctx.beginPath();
    ctx.ellipse(
      cx + radius * 0.22,
      cy - radius * 0.88,
      radius * 0.32,
      radius * 0.16,
      -0.45,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
}
