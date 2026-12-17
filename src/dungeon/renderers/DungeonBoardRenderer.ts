import { FloorPalette, Point, TileType, VisibilityState } from '../core/Types.js';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class DungeonBoardRenderer {
  private baseDark: RgbColor = { r: 29, g: 32, b: 33 };
  private baseLight: RgbColor = { r: 36, g: 39, b: 40 };

  public render(
    ctx: CanvasRenderingContext2D,
    size: number,
    tileCount: number,
    gridSize: number,
    tiles: TileType[][],
    visibility: VisibilityState[][],
    playerVisualPos: Point,
    exitPos: Point,
    hasKey: boolean,
    palette: FloorPalette,
    phase: number
  ): void {
    ctx.fillStyle = '#141617';
    ctx.fillRect(0, 0, size, size);
    const tint = this.hexToRgb(palette.tint);
    const darkFloor = this.mixColors(this.baseDark, tint, 0.06);
    const lightFloor = this.mixColors(this.baseLight, tint, 0.1);
    for (let y = 0; y < tileCount; y++) {
      for (let x = 0; x < tileCount; x++) {
        const vis = visibility[y][x];
        if (vis === 'HIDDEN') {
          continue;
        }
        if (tiles[y][x] === 'FLOOR') {
          ctx.fillStyle = (x + y) % 2 === 0 ? darkFloor : lightFloor;
          ctx.fillRect(x * gridSize, y * gridSize, Math.ceil(gridSize), Math.ceil(gridSize));
        }
      }
    }
    this.drawGridLines(ctx, size, tileCount, gridSize, tint);
    if (visibility[exitPos.y][exitPos.x] !== 'HIDDEN') {
      this.drawExitPortal(ctx, exitPos, gridSize, hasKey, phase);
    }
    this.drawWalls(ctx, tileCount, gridSize, tiles, visibility, tint);
    this.drawTorchGlow(ctx, playerVisualPos, gridSize, palette);
    this.drawFogOverlay(ctx, tileCount, gridSize, visibility);
    const vignette = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.3,
      size / 2,
      size / 2,
      size * 0.72
    );
    vignette.addColorStop(0, 'rgba(20, 22, 23, 0)');
    vignette.addColorStop(1, 'rgba(8, 10, 11, 0.72)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);
    const inset = gridSize * 0.1;
    ctx.save();
    ctx.strokeStyle = this.rgba(tint, 0.28);
    ctx.lineWidth = Math.max(1.5, gridSize * 0.07);
    ctx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
    ctx.restore();
  }

  private drawGridLines(
    ctx: CanvasRenderingContext2D,
    size: number,
    tileCount: number,
    gridSize: number,
    tint: RgbColor
  ): void {
    ctx.strokeStyle = this.rgba(tint, 0.08);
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
  }

  private drawExitPortal(
    ctx: CanvasRenderingContext2D,
    exitPos: Point,
    gridSize: number,
    hasKey: boolean,
    phase: number
  ): void {
    const half = gridSize / 2;
    const cx = exitPos.x * gridSize + half;
    const cy = exitPos.y * gridSize + half;
    const pulse = 1 + Math.sin(phase * 3.4) * 0.07;
    const radius = gridSize * 0.38 * pulse;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius * 1.35);
    if (hasKey) {
      grad.addColorStop(0, 'rgba(251, 241, 199, 0.95)');
      grad.addColorStop(0.45, 'rgba(211, 134, 155, 0.78)');
      grad.addColorStop(1, 'rgba(177, 98, 134, 0)');
    } else {
      grad.addColorStop(0, 'rgba(146, 131, 116, 0.5)');
      grad.addColorStop(0.6, 'rgba(80, 73, 69, 0.45)');
      grad.addColorStop(1, 'rgba(60, 56, 54, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hasKey ? '#fabd2f' : '#7c6f64';
    ctx.lineWidth = Math.max(1.5, gridSize * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawWalls(
    ctx: CanvasRenderingContext2D,
    tileCount: number,
    gridSize: number,
    tiles: TileType[][],
    visibility: VisibilityState[][],
    tint: RgbColor
  ): void {
    const pad = gridSize * 0.06;
    const inner = gridSize - pad * 2;
    const radius = gridSize * 0.2;
    ctx.save();
    for (let y = 0; y < tileCount; y++) {
      for (let x = 0; x < tileCount; x++) {
        if (tiles[y][x] !== 'WALL' || visibility[y][x] === 'HIDDEN') {
          continue;
        }
        const px = x * gridSize + pad;
        const py = y * gridSize + pad;
        ctx.fillStyle = '#3c3836';
        this.roundRect(ctx, px, py, inner, inner, radius);
        ctx.fill();
        ctx.fillStyle = '#504945';
        this.roundRect(
          ctx,
          px + gridSize * 0.05,
          py + gridSize * 0.05,
          inner - gridSize * 0.12,
          inner - gridSize * 0.15,
          radius * 0.75
        );
        ctx.fill();
        ctx.fillStyle = 'rgba(235, 219, 178, 0.08)';
        this.roundRect(
          ctx,
          px + gridSize * 0.08,
          py + gridSize * 0.07,
          inner - gridSize * 0.22,
          inner * 0.25,
          radius * 0.5
        );
        ctx.fill();
        ctx.strokeStyle = this.rgba(tint, 0.28);
        ctx.lineWidth = Math.max(1, gridSize * 0.045);
        this.roundRect(ctx, px, py, inner, inner, radius);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawTorchGlow(
    ctx: CanvasRenderingContext2D,
    playerVisualPos: Point,
    gridSize: number,
    palette: FloorPalette
  ): void {
    const half = gridSize / 2;
    const cx = playerVisualPos.x * gridSize + half;
    const cy = playerVisualPos.y * gridSize + half;
    const torch = this.hexToRgb(palette.torch);
    const glow = ctx.createRadialGradient(cx, cy, gridSize * 0.3, cx, cy, gridSize * 4.5);
    glow.addColorStop(0, this.rgba(torch, 0.16));
    glow.addColorStop(0.55, this.rgba(torch, 0.06));
    glow.addColorStop(1, 'rgba(29, 32, 33, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, gridSize * 20, gridSize * 20);
  }

  private drawFogOverlay(
    ctx: CanvasRenderingContext2D,
    tileCount: number,
    gridSize: number,
    visibility: VisibilityState[][]
  ): void {
    for (let y = 0; y < tileCount; y++) {
      for (let x = 0; x < tileCount; x++) {
        const vis = visibility[y][x];
        if (vis === 'HIDDEN') {
          ctx.fillStyle = '#141617';
          ctx.fillRect(x * gridSize, y * gridSize, Math.ceil(gridSize), Math.ceil(gridSize));
        } else if (vis === 'EXPLORED') {
          ctx.fillStyle = 'rgba(16, 18, 19, 0.56)';
          ctx.fillRect(x * gridSize, y * gridSize, Math.ceil(gridSize), Math.ceil(gridSize));
        }
      }
    }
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
