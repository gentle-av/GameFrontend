import { ColorUtils, RgbColor } from '../../../core/utils/ColorUtils.js';
import { Point } from '../core/Types.js';

export class ObstacleRenderer {

  public render(
    ctx: CanvasRenderingContext2D,
    obstacles: Point[],
    gridSize: number,
    tint: RgbColor
  ): void {
    if (obstacles.length === 0) {
      return;
    }
    const pad = gridSize * 0.08;
    const innerSize = gridSize - pad * 2;
    const shadowOffset = gridSize * 0.22;
    const radius = gridSize * 0.22;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = gridSize * 0.65;
    ctx.shadowOffsetX = shadowOffset;
    ctx.shadowOffsetY = shadowOffset * 1.2;
    ctx.fillStyle = 'rgba(8, 10, 10, 0.72)';
    obstacles.forEach(wall => {
      this.roundRect(
        ctx,
        wall.x * gridSize + pad,
        wall.y * gridSize + pad,
        innerSize,
        innerSize,
        radius
      );
      ctx.fill();
    });
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = gridSize * 0.24;
    ctx.shadowOffsetX = shadowOffset * 0.55;
    ctx.shadowOffsetY = shadowOffset * 0.65;
    ctx.fillStyle = 'rgba(8, 10, 10, 0.65)';
    obstacles.forEach(wall => {
      this.roundRect(
        ctx,
        wall.x * gridSize + pad,
        wall.y * gridSize + pad,
        innerSize,
        innerSize,
        radius
      );
      ctx.fill();
    });
    ctx.restore();
    ctx.save();
    obstacles.forEach(wall => {
      const x = wall.x * gridSize + pad;
      const y = wall.y * gridSize + pad;
      ctx.fillStyle = '#3c3836';
      this.roundRect(ctx, x, y, innerSize, innerSize, radius);
      ctx.fill();
      ctx.fillStyle = '#282828';
      this.roundRect(
        ctx,
        x + gridSize * 0.05,
        y + gridSize * 0.1,
        innerSize - gridSize * 0.08,
        innerSize - gridSize * 0.12,
        radius * 0.85
      );
      ctx.fill();
      ctx.fillStyle = '#504945';
      this.roundRect(
        ctx,
        x + gridSize * 0.05,
        y + gridSize * 0.05,
        innerSize - gridSize * 0.14,
        innerSize - gridSize * 0.16,
        radius * 0.72
      );
      ctx.fill();
      ctx.fillStyle = 'rgba(235, 219, 178, 0.09)';
      this.roundRect(
        ctx,
        x + gridSize * 0.08,
        y + gridSize * 0.07,
        innerSize - gridSize * 0.24,
        innerSize * 0.28,
        radius * 0.5
      );
      ctx.fill();
      ctx.strokeStyle = ColorUtils.rgba(tint, 0.36);
      ctx.lineWidth = Math.max(1, gridSize * 0.05);
      this.roundRect(ctx, x, y, innerSize, innerSize, radius);
      ctx.stroke();
    });
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}
