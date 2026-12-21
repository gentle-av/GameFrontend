import { FloatingText, ProjectileEffect } from '../core/Types.js';

export class EffectsRenderer {

  public renderProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: ProjectileEffect[],
    gridSize: number,
    now: number
  ): void {
    const half = gridSize / 2;
    ctx.save();
    projectiles.forEach(proj => {
      const t = Math.min(1, Math.max(0, (now - proj.startTime) / proj.durationMs));
      const x = (proj.fromX + (proj.toX - proj.fromX) * t) * gridSize + half;
      const y = (proj.fromY + (proj.toY - proj.fromY) * t) * gridSize + half;
      const glow = ctx.createRadialGradient(x, y, 1, x, y, gridSize * 0.34);
      glow.addColorStop(0, '#fbf1c7');
      glow.addColorStop(0.45, proj.color);
      glow.addColorStop(1, 'rgba(211, 134, 155, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, gridSize * 0.34, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  public renderFloatingTexts(
    ctx: CanvasRenderingContext2D,
    texts: FloatingText[],
    gridSize: number,
    now: number
  ): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(11, Math.round(gridSize * 0.46));
    ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
    texts.forEach(item => {
      const t = Math.min(1, Math.max(0, (now - item.startTime) / item.durationMs));
      const cx = (item.x + 0.5) * gridSize;
      const cy = (item.y + 0.35 - t * 0.85) * gridSize;
      ctx.globalAlpha = 1 - Math.pow(t, 2);
      ctx.lineWidth = Math.max(2, gridSize * 0.1);
      ctx.strokeStyle = '#1d2021';
      ctx.strokeText(item.text, cx, cy);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, cx, cy);
    });
    ctx.restore();
  }
}
