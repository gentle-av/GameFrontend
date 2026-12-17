import { PiecePalette } from '../core/Types.js';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class BoardRenderer {
  private baseDark: RgbColor = { r: 29, g: 32, b: 33 };
  private baseLight: RgbColor = { r: 35, g: 38, b: 39 };
  private levelTints: string[] = ['#fe8019', '#b8bb26', '#83a598', '#d3869b', '#8ec07c', '#fabd2f'];

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cols: number,
    rows: number,
    cellSize: number,
    level: number,
    activePalette: PiecePalette | null
  ): void {
    const tintHex = activePalette ? activePalette.main : this.levelTints[(level - 1) % this.levelTints.length];
    const tint = this.hexToRgb(tintHex);
    const tintStrength = 0.05 + ((level - 1) % 3) * 0.02;
    const darkCell = this.mixColors(this.baseDark, tint, tintStrength * 0.65);
    const lightCell = this.mixColors(this.baseLight, tint, tintStrength * 1.15);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? darkCell : lightCell;
        ctx.fillRect(col * cellSize, row * cellSize, Math.ceil(cellSize), Math.ceil(cellSize));
      }
    }
    this.drawCornerMarks(ctx, width, height, cellSize, tint);
    ctx.strokeStyle = this.rgba(tint, 0.11);
    ctx.lineWidth = Math.max(1, cellSize * 0.04);
    for (let c = 1; c < cols; c++) {
      const x = c * cellSize;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      const y = r * cellSize;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.35,
      width / 2,
      height / 2,
      height * 0.68
    );
    vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
    vignette.addColorStop(1, 'rgba(10, 12, 13, 0.68)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    const inset = cellSize * 0.1;
    ctx.save();
    ctx.strokeStyle = this.rgba(tint, 0.28);
    ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.restore();
  }

  private drawCornerMarks(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cellSize: number,
    tint: RgbColor
  ): void {
    const arm = cellSize * 1.1;
    const inset = cellSize * 0.32;
    ctx.save();
    ctx.strokeStyle = this.rgba(tint, 0.24);
    ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
    const corners: [number, number, number, number][] = [
      [inset, inset, 1, 1],
      [width - inset, inset, -1, 1],
      [inset, height - inset, 1, -1],
      [width - inset, height - inset, -1, -1]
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
