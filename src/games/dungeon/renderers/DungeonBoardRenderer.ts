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
    width: number,
    height: number,
    cols: number,
    rows: number,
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
    ctx.fillRect(0, 0, width, height);
    const tint = this.hexToRgb(palette.tint);
    const darkFloor = this.mixColors(this.baseDark, tint, 0.06);
    const lightFloor = this.mixColors(this.baseLight, tint, 0.1);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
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
    this.drawGridLines(ctx, width, height, cols, rows, gridSize, tint);
    if (visibility[exitPos.y][exitPos.x] !== 'HIDDEN') {
      this.drawExitPortal(ctx, exitPos, gridSize, hasKey, phase);
    }
    this.drawWalls(ctx, cols, rows, gridSize, tiles, visibility, tint);
    this.drawTorchGlow(ctx, width, height, playerVisualPos, gridSize, palette);
    this.drawFogOverlay(ctx, cols, rows, gridSize, visibility);
    const maxDim = Math.max(width, height);
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      maxDim * 0.28,
      width / 2,
      height / 2,
      maxDim * 0.65
    );
    vignette.addColorStop(0, 'rgba(20, 22, 23, 0)');
    vignette.addColorStop(1, 'rgba(8, 10, 11, 0.72)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    const inset = gridSize * 0.1;
    ctx.save();
    ctx.strokeStyle = this.rgba(tint, 0.28);
    ctx.lineWidth = Math.max(1.5, gridSize * 0.07);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.restore();
  }

  private drawGridLines(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cols: number,
    rows: number,
    gridSize: number,
    tint: RgbColor
  ): void {
    ctx.strokeStyle = this.rgba(tint, 0.08);
    ctx.lineWidth = Math.max(1, gridSize * 0.04);
    for (let x = 1; x < cols; x++) {
      const pos = x * gridSize;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, height);
      ctx.stroke();
    }
    for (let y = 1; y < rows; y++) {
      const pos = y * gridSize;
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(width, pos);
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
    const pad = gridSize * 0.14;
    const x = exitPos.x * gridSize + pad;
    const y = exitPos.y * gridSize + pad;
    const w = gridSize - pad * 2;
    const h = gridSize - pad * 2;
    const radius = gridSize * 0.16;
    ctx.save();
    if (hasKey) {
      const pulse = 1 + Math.sin(phase * 3.2) * 0.12;
      const cx = exitPos.x * gridSize + gridSize / 2;
      const cy = exitPos.y * gridSize + gridSize / 2;
      const aura = ctx.createRadialGradient(cx, cy, gridSize * 0.1, cx, cy, gridSize * 0.85 * pulse);
      aura.addColorStop(0, 'rgba(250, 189, 47, 0.42)');
      aura.addColorStop(0.6, 'rgba(211, 134, 155, 0.18)');
      aura.addColorStop(1, 'rgba(211, 134, 155, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, gridSize * 0.85 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0d0f10';
    this.roundRect(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.save();
    this.roundRect(ctx, x, y, w, h, radius);
    ctx.clip();
    const steps = 5;
    const wallSide = w * 0.14;
    const topWall = h * 0.12;
    ctx.fillStyle = '#282828';
    ctx.fillRect(x, y, wallSide, h);
    ctx.fillRect(x + w - wallSide, y, wallSide, h);
    ctx.fillStyle = '#1d2021';
    ctx.fillRect(x, y, w, topWall);
    const stairX = x + wallSide;
    const stairW = w - wallSide * 2;
    const stairTop = y + topWall;
    const stairH = h - topWall;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const sy = stairTop + stairH * t0;
      const sh = stairH * (t1 - t0);
      const shrink = t0 * stairW * 0.18;
      const sx = stairX + shrink;
      const sw = stairW - shrink * 2;
      const depthFade = 1 - t0 * 0.72;
      const baseR = Math.round(80 * depthFade);
      const baseG = Math.round(73 * depthFade);
      const baseB = Math.round(69 * depthFade);
      ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      ctx.fillRect(sx, sy, sw, sh * 0.68);
      ctx.fillStyle = `rgba(235, 219, 178, ${0.14 * depthFade})`;
      ctx.fillRect(sx, sy, sw, Math.max(1, sh * 0.14));
      ctx.fillStyle = `rgb(${Math.round(baseR * 0.45)}, ${Math.round(baseG * 0.45)}, ${Math.round(baseB * 0.45)})`;
      ctx.fillRect(sx, sy + sh * 0.68, sw, sh * 0.32);
    }
    const pitGrad = ctx.createLinearGradient(0, stairTop, 0, y + h);
    if (hasKey) {
      const shimmer = 0.45 + Math.sin(phase * 3.6) * 0.15;
      pitGrad.addColorStop(0, 'rgba(13, 15, 16, 0.05)');
      pitGrad.addColorStop(0.55, `rgba(211, 134, 155, ${shimmer * 0.55})`);
      pitGrad.addColorStop(1, `rgba(250, 189, 47, ${shimmer})`);
    } else {
      pitGrad.addColorStop(0, 'rgba(13, 15, 16, 0.1)');
      pitGrad.addColorStop(0.5, 'rgba(13, 15, 16, 0.62)');
      pitGrad.addColorStop(1, 'rgba(8, 9, 10, 0.94)');
    }
    ctx.fillStyle = pitGrad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = hasKey ? '#fabd2f' : '#665c54';
    ctx.lineWidth = Math.max(1.5, gridSize * 0.075);
    this.roundRect(ctx, x, y, w, h, radius);
    ctx.stroke();
    ctx.restore();
  }

  private drawWalls(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    gridSize: number,
    tiles: TileType[][],
    visibility: VisibilityState[][],
    tint: RgbColor
  ): void {
    const pad = gridSize * 0.06;
    const inner = gridSize - pad * 2;
    const radius = gridSize * 0.2;
    ctx.save();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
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
    width: number,
    height: number,
    playerVisualPos: Point,
    gridSize: number,
    palette: FloorPalette
  ): void {
    const half = gridSize / 2;
    const cx = playerVisualPos.x * gridSize + half;
    const cy = playerVisualPos.y * gridSize + half;
    const torch = this.hexToRgb(palette.torch);
    const glow = ctx.createRadialGradient(cx, cy, gridSize * 0.3, cx, cy, gridSize * 4.7);
    glow.addColorStop(0, this.rgba(torch, 0.16));
    glow.addColorStop(0.55, this.rgba(torch, 0.06));
    glow.addColorStop(1, 'rgba(29, 32, 33, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  private drawFogOverlay(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    gridSize: number,
    visibility: VisibilityState[][]
  ): void {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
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
