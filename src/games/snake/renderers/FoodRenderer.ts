import { Point } from '../core/Types.js';

export class FoodRenderer {

  public render(ctx: CanvasRenderingContext2D, foodPos: Point, gridSize: number, phase: number): void {
    const half = gridSize / 2;
    const cx = foodPos.x * gridSize + half;
    const cy = foodPos.y * gridSize + half + gridSize * 0.04;
    const pulse = 1 + Math.sin(phase * 1.8) * 0.05;
    const radius = (half - gridSize * 0.12) * pulse;
    this.drawShadows(ctx, cx, cy, radius, gridSize);
    this.drawAppleBody(ctx, cx, cy, radius, gridSize);
    this.drawStemAndLeaf(ctx, cx, cy, radius, gridSize);
  }

  private drawShadows(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    gridSize: number
  ): void {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = gridSize * 0.55;
    ctx.shadowOffsetX = gridSize * 0.16;
    ctx.shadowOffsetY = gridSize * 0.2;
    ctx.fillStyle = 'rgba(8, 10, 10, 0.65)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.68, radius * 0.92, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = gridSize * 0.2;
    ctx.shadowOffsetX = gridSize * 0.05;
    ctx.shadowOffsetY = gridSize * 0.1;
    ctx.fillStyle = 'rgba(8, 10, 10, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.78, radius * 0.68, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAppleBody(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    gridSize: number
  ): void {
    ctx.save();
    const gradient = ctx.createRadialGradient(
      cx - radius * 0.32,
      cy - radius * 0.32,
      radius * 0.08,
      cx,
      cy,
      radius
    );
    gradient.addColorStop(0, '#fe8019');
    gradient.addColorStop(0.28, '#fb4934');
    gradient.addColorStop(0.72, '#cc241d');
    gradient.addColorStop(1, '#680004');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d2021';
    ctx.lineWidth = Math.max(1.2, gridSize * 0.06);
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 241, 199, 0.48)';
    ctx.beginPath();
    ctx.ellipse(
      cx - radius * 0.34,
      cy - radius * 0.32,
      radius * 0.28,
      radius * 0.15,
      -0.65,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.fillStyle = 'rgba(251, 241, 199, 0.72)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.42, cy - radius * 0.2, radius * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 189, 47, 0.28)';
    ctx.lineWidth = Math.max(1, gridSize * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.82, Math.PI * 0.15, Math.PI * 0.65);
    ctx.stroke();
    ctx.fillStyle = 'rgba(29, 32, 33, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx + radius * 0.04, cy - radius * 0.62, radius * 0.26, radius * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawStemAndLeaf(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    gridSize: number
  ): void {
    ctx.save();
    ctx.strokeStyle = '#504945';
    ctx.lineWidth = Math.max(1.6, gridSize * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.02, cy - radius * 0.62);
    ctx.quadraticCurveTo(
      cx + radius * 0.05,
      cy - radius * 1.05,
      cx + radius * 0.22,
      cy - radius * 1.15
    );
    ctx.stroke();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = gridSize * 0.15;
    ctx.shadowOffsetY = gridSize * 0.06;
    const leafGradient = ctx.createLinearGradient(
      cx + radius * 0.05,
      cy - radius * 0.95,
      cx + radius * 0.65,
      cy - radius * 0.75
    );
    leafGradient.addColorStop(0, '#b8bb26');
    leafGradient.addColorStop(1, '#79740e');
    ctx.fillStyle = leafGradient;
    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.06, cy - radius * 0.88);
    ctx.quadraticCurveTo(
      cx + radius * 0.42,
      cy - radius * 1.18,
      cx + radius * 0.68,
      cy - radius * 0.86
    );
    ctx.quadraticCurveTo(
      cx + radius * 0.38,
      cy - radius * 0.66,
      cx + radius * 0.06,
      cy - radius * 0.88
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1d2021';
    ctx.lineWidth = Math.max(0.8, gridSize * 0.04);
    ctx.stroke();
    ctx.restore();
  }
}
