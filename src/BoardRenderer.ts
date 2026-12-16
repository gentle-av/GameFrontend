import { LevelPalette, Point } from './Types.js';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class BoardRenderer {
  private baseDark: RgbColor = { r: 29, g: 32, b: 33 };
  private baseLight: RgbColor = { r: 35, g: 38, b: 39 };

  public render(
    ctx: CanvasRenderingContext2D,
    size: number,
    tileCount: number,
    gridSize: number,
    palette: LevelPalette,
    level: number,
    visualLength: number,
    obstacles: Point[]
  ): void {
    const tint = this.hexToRgb(palette.body);
    const tintStrength = 0.06 + ((level - 1) % 3) * 0.025;
    const darkCell = this.mixColors(this.baseDark, tint, tintStrength * 0.65);
    const lightCell = this.mixColors(this.baseLight, tint, tintStrength * 1.15);
    for (let row = 0; row < tileCount; row++) {
      for (let col = 0; col < tileCount; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? darkCell : lightCell;
        ctx.fillRect(
          col * gridSize,
          row * gridSize,
          Math.ceil(gridSize),
          Math.ceil(gridSize)
        );
      }
    }
    this.drawCornerMarks(ctx, size, gridSize, tint, level);
    ctx.strokeStyle = this.rgba(tint, 0.12);
    ctx.lineWidth = Math.max(1, gridSize * 0.04);
    for (let i = 1; i < tileCount; i++) {
      const pos = i * gridSize;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }
    const vignette = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.26,
      size / 2,
      size / 2,
      size * 0.72
    );
    vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
    vignette.addColorStop(1, 'rgba(10, 12, 13, 0.65)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);
    this.drawObstacles(ctx, obstacles, gridSize, tint);
    const borderInset = gridSize * 0.12;
    const borderAlpha = visualLength >= 16 ? 0.42 : 0.24;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = gridSize * 0.45;
    ctx.strokeStyle = this.rgba(tint, borderAlpha);
    ctx.lineWidth = Math.max(1.5, gridSize * 0.08);
    ctx.strokeRect(borderInset, borderInset, size - borderInset * 2, size - borderInset * 2);
    ctx.restore();
  }

  private drawObstacles(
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
      ctx.strokeStyle = this.rgba(tint, 0.36);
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

  private drawCornerMarks(
    ctx: CanvasRenderingContext2D,
    size: number,
    gridSize: number,
    tint: RgbColor,
    level: number
  ): void {
    const pattern = (level - 1) % 3;
    const arm = gridSize * 1.4;
    const inset = gridSize * 0.35;
    ctx.save();
    ctx.strokeStyle = this.rgba(tint, 0.22);
    ctx.lineWidth = Math.max(1.5, gridSize * 0.07);
    if (pattern === 0) {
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
    } else if (pattern === 1) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, gridSize * 3, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const mid = size / 2;
      const diamond = gridSize * 3.2;
      ctx.beginPath();
      ctx.moveTo(mid, mid - diamond);
      ctx.lineTo(mid + diamond, mid);
      ctx.lineTo(mid, mid + diamond);
      ctx.lineTo(mid - diamond, mid);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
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
