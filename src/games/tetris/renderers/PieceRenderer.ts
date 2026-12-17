import { PIECE_PALETTES } from '../core/Tetromino.js';
import { PiecePalette, Point, TetrominoType } from '../core/Types.js';

export class PieceRenderer {

  public renderPieceBlocks(
    ctx: CanvasRenderingContext2D,
    blocks: Point[],
    type: TetrominoType,
    cellSize: number,
    phase: number,
    waveStrength: number = 1,
    deathProgress: number = 0,
    withShadow: boolean = true
  ): void {
    if (blocks.length === 0) {
      return;
    }
    const palette = PIECE_PALETTES[type];
    const sorted = [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);
    if (withShadow) {
      this.drawShadows(ctx, sorted, cellSize, phase, waveStrength, deathProgress);
    }
    sorted.forEach((block, index) => {
      if (block.y < -0.8) {
        return;
      }
      const wave = Math.sin(phase * 3.2 - index * 1.15 - block.y * 0.55);
      const pulse = 1 + wave * 0.085 * waveStrength;
      const swayX = Math.cos(phase * 2.4 + block.y * 0.9) * cellSize * 0.025 * waveStrength;
      const swayY = Math.sin(phase * 2.8 + block.x * 0.9) * cellSize * 0.02 * waveStrength;
      this.drawSingleBlock(
        ctx,
        block.x * cellSize + swayX,
        block.y * cellSize + swayY,
        cellSize,
        palette,
        pulse,
        wave,
        deathProgress
      );
    });
  }

  public renderGhostBlocks(
    ctx: CanvasRenderingContext2D,
    blocks: Point[],
    type: TetrominoType,
    cellSize: number,
    phase: number
  ): void {
    const palette = PIECE_PALETTES[type];
    ctx.save();
    blocks.forEach((block, index) => {
      if (block.y < 0) {
        return;
      }
      const wave = Math.sin(phase * 3.2 - index * 1.15);
      const pad = cellSize * (0.14 - wave * 0.02);
      const size = cellSize - pad * 2;
      const x = block.x * cellSize + pad;
      const y = block.y * cellSize + pad;
      const radius = cellSize * 0.24;
      ctx.fillStyle = this.hexToRgba(palette.main, 0.11);
      this.roundRect(ctx, x, y, size, size, radius);
      ctx.fill();
      ctx.strokeStyle = this.hexToRgba(palette.light, 0.34);
      ctx.lineWidth = Math.max(1.2, cellSize * 0.06);
      this.roundRect(ctx, x, y, size, size, radius);
      ctx.stroke();
    });
    ctx.restore();
  }

  public renderLineClearWave(
    ctx: CanvasRenderingContext2D,
    lineY: number,
    cells: (TetrominoType | null)[],
    cellSize: number,
    progress: number
  ): void {
    const t = Math.min(1, Math.max(0, progress));
    const cols = cells.length;
    const center = (cols - 1) / 2;
    ctx.save();
    for (let x = 0; x < cols; x++) {
      const type = cells[x];
      if (!type) {
        continue;
      }
      const dist = Math.abs(x - center) / Math.max(1, center);
      const localT = Math.min(1, Math.max(0, (t - dist * 0.22) / 0.78));
      if (localT >= 1) {
        continue;
      }
      const palette = PIECE_PALETTES[type];
      const scale = 1 + Math.sin(localT * Math.PI) * 0.28 - localT * 0.85;
      const lift = -Math.sin(localT * Math.PI) * cellSize * 0.35;
      ctx.save();
      ctx.globalAlpha = 1 - Math.pow(localT, 2);
      this.drawSingleBlock(
        ctx,
        x * cellSize,
        lineY * cellSize + lift,
        cellSize,
        palette,
        Math.max(0.1, scale),
        1,
        0,
        localT
      );
      ctx.restore();
    }
    const flashAlpha = Math.sin(t * Math.PI) * 0.65;
    const flashGrad = ctx.createLinearGradient(0, lineY * cellSize, cols * cellSize, (lineY + 1) * cellSize);
    flashGrad.addColorStop(0, 'rgba(251, 241, 199, 0)');
    flashGrad.addColorStop(0.5, `rgba(251, 241, 199, ${flashAlpha})`);
    flashGrad.addColorStop(1, 'rgba(251, 241, 199, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, lineY * cellSize, cols * cellSize, cellSize);
    ctx.restore();
  }

  private drawShadows(
    ctx: CanvasRenderingContext2D,
    blocks: Point[],
    cellSize: number,
    phase: number,
    waveStrength: number,
    deathProgress: number
  ): void {
    const flatten = 1 - deathProgress * 0.55;
    const offset = cellSize * 0.2 * flatten;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.84)';
    ctx.shadowBlur = cellSize * 0.58 * flatten;
    ctx.shadowOffsetX = offset;
    ctx.shadowOffsetY = offset * 1.2;
    ctx.fillStyle = 'rgba(8, 10, 10, 0.62)';
    blocks.forEach((block, index) => {
      if (block.y < -0.5) {
        return;
      }
      const wave = Math.sin(phase * 3.2 - index * 1.15 - block.y * 0.55);
      const pulse = 1 + wave * 0.085 * waveStrength;
      const size = cellSize * 0.86 * pulse;
      const pad = (cellSize - size) / 2;
      this.roundRect(ctx, block.x * cellSize + pad, block.y * cellSize + pad, size, size, cellSize * 0.24);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawSingleBlock(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    cellSize: number,
    palette: PiecePalette,
    pulse: number,
    wave: number,
    deathProgress: number,
    flashMix: number = 0
  ): void {
    const baseSize = cellSize * 0.88 * pulse;
    const offset = (cellSize - baseSize) / 2;
    const x = px + offset;
    const y = py + offset;
    const radius = Math.max(2, baseSize * 0.28);
    ctx.save();
    ctx.fillStyle = '#1d2021';
    this.roundRect(ctx, x - cellSize * 0.03, y - cellSize * 0.03, baseSize + cellSize * 0.06, baseSize + cellSize * 0.06, radius * 1.08);
    ctx.fill();
    const cx = x + baseSize / 2;
    const cy = y + baseSize / 2;
    const grad = ctx.createRadialGradient(
      cx - baseSize * 0.24,
      cy - baseSize * 0.24,
      baseSize * 0.06,
      cx,
      cy,
      baseSize * 0.78
    );
    const lightCol = this.blendColor(palette.light, deathProgress, flashMix);
    const mainCol = this.blendColor(palette.main, deathProgress, flashMix);
    const darkCol = this.blendColor(palette.dark, deathProgress, flashMix);
    grad.addColorStop(0, lightCol);
    grad.addColorStop(0.45, mainCol);
    grad.addColorStop(1, darkCol);
    ctx.fillStyle = grad;
    this.roundRect(ctx, x, y, baseSize, baseSize, radius);
    ctx.fill();
    const coreScale = 0.46 + wave * 0.06;
    const coreSize = baseSize * coreScale;
    const coreOffset = (baseSize - coreSize) / 2;
    ctx.fillStyle = this.blendColor(palette.accent, deathProgress, flashMix);
    ctx.globalAlpha *= 0.26 + Math.max(0, wave) * 0.14;
    this.roundRect(ctx, x + coreOffset, y + coreOffset, coreSize, coreSize, radius * 0.65);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(251, 241, 199, 0.34)';
    this.roundRect(
      ctx,
      x + baseSize * 0.14,
      y + baseSize * 0.1,
      baseSize * 0.56,
      baseSize * 0.18,
      radius * 0.5
    );
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 241, 199, 0.22)';
    ctx.lineWidth = Math.max(1, cellSize * 0.045);
    this.roundRect(ctx, x, y, baseSize, baseSize, radius);
    ctx.stroke();
    ctx.restore();
  }

  private blendColor(hex: string, deathProgress: number, flashMix: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    if (deathProgress > 0) {
      const t = Math.min(1, Math.max(0, deathProgress));
      const luma = r * 0.299 + g * 0.587 + b * 0.114;
      const ashR = luma * 0.42 + 65;
      const ashG = luma * 0.4 + 60;
      const ashB = luma * 0.38 + 54;
      r = Math.round(r + (ashR - r) * t);
      g = Math.round(g + (ashG - g) * t);
      b = Math.round(b + (ashB - b) * t);
    }
    if (flashMix > 0) {
      const f = Math.min(1, Math.max(0, flashMix));
      r = Math.round(r + (251 - r) * f);
      g = Math.round(g + (241 - g) * f);
      b = Math.round(b + (199 - b) * f);
    }
    return `rgb(${r}, ${g}, ${b})`;
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ): void {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
