import { LevelPalette } from './Types.js';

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
    visualLength: number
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
      size * 0.3,
      size / 2,
      size / 2,
      size * 0.72
    );
    vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
    vignette.addColorStop(1, 'rgba(13, 15, 16, 0.52)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);
    const borderInset = gridSize * 0.12;
    const borderAlpha = visualLength >= 16 ? 0.42 : 0.24;
    ctx.strokeStyle = this.rgba(tint, borderAlpha);
    ctx.lineWidth = Math.max(1.5, gridSize * 0.08);
    ctx.strokeRect(borderInset, borderInset, size - borderInset * 2, size - borderInset * 2);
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
