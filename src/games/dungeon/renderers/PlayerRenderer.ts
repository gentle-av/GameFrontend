import { PlayerState, Point } from '../core/Types.js';

export class PlayerRenderer {

  public render(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    visualPos: Point,
    gridSize: number,
    phase: number,
    deathProgress: number,
    descentProgress: number = 0
  ): void {
    const descendT = Math.min(1, Math.max(0, descentProgress));
    const descendEase = descendT * descendT;
    const half = gridSize / 2;
    const cx = visualPos.x * gridSize + half;
    const cy = visualPos.y * gridSize + half + descendEase * gridSize * 0.24;
    const shrink =
      (1 - Math.min(1, deathProgress * 1.4) * 0.32) * (1 - descendEase * 0.68);
    const breathe = 1 + Math.sin(phase * 3.1) * 0.04 * (1 - descendT);
    const radius = gridSize * 0.39 * breathe * shrink;
    const shadowAlpha = Math.max(0.2, 1 - deathProgress * 0.7) * (1 - descendEase);
    if (shadowAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = shadowAlpha;
      ctx.fillStyle = 'rgba(8, 10, 10, 0.58)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + radius * 0.68, radius * 0.95, radius * 0.95 * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, 1 - deathProgress * 0.7) * (1 - descendEase * 0.95);
    const bodyGrad = ctx.createRadialGradient(
      cx - radius * 0.25,
      cy - radius * 0.25,
      1,
      cx,
      cy,
      radius
    );
    bodyGrad.addColorStop(0, '#fbf1c7');
    bodyGrad.addColorStop(0.35, '#fabd2f');
    bodyGrad.addColorStop(0.85, '#fe8019');
    bodyGrad.addColorStop(1, '#d65d0e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d2021';
    ctx.lineWidth = Math.max(1.4, gridSize * 0.07 * (1 - descendEase * 0.5));
    ctx.stroke();
    const eyeShift = player.facingX * radius * 0.22;
    ctx.fillStyle = '#1d2021';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.22 + eyeShift, cy - radius * 0.1, radius * 0.14, 0, Math.PI * 2);
    ctx.arc(cx + radius * 0.26 + eyeShift, cy - radius * 0.1, radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
