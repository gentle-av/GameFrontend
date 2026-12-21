import { ColorUtils } from '../../../core/utils/ColorUtils.js';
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
      ctx.fillStyle = ColorUtils.hexToRgba(palette.main, 0.11);
      this.roundRect(ctx, x, y, size, size, radius);
      ctx.fill();
      ctx.strokeStyle = ColorUtils.hexToRgba(palette.light, 0.34);
      ctx.lineWidth = Math.max(1.2, cellSize * 0.06);
      this.roundRect(ctx, x, y, size, size, radius);
      ctx.stroke();
    });
    ctx.restore();
  }

  public drawSingleBlock(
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
    this.roundRect(
      ctx,
      x - cellSize * 0.03,
      y - cellSize * 0.03,
      baseSize + cellSize * 0.06,
      baseSize + cellSize * 0.06,
      radius * 1.08
    );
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
    const lightCol = this.blendBlockColor(palette.light, deathProgress, flashMix);
    const mainCol = this.blendBlockColor(palette.main, deathProgress, flashMix);
    const darkCol = this.blendBlockColor(palette.dark, deathProgress, flashMix);
    grad.addColorStop(0, lightCol);
    grad.addColorStop(0.45, mainCol);
    grad.addColorStop(1, darkCol);
    ctx.fillStyle = grad;
    this.roundRect(ctx, x, y, baseSize, baseSize, radius);
    ctx.fill();
    const coreScale = 0.46 + wave * 0.06;
    const coreSize = baseSize * coreScale;
    const coreOffset = (baseSize - coreSize) / 2;
    ctx.fillStyle = this.blendBlockColor(palette.accent, deathProgress, flashMix);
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

  private blendBlockColor(hex: string, deathProgress: number, flashMix: number): string {
    const ashed = ColorUtils.blendToAsh(hex, deathProgress, 0.44);
    if (flashMix <= 0) {
      return ashed;
    }
    const nums = ashed.match(/\d+/g);
    if (!nums || nums.length < 3) {
      return ashed;
    }
    const f = Math.min(1, Math.max(0, flashMix));
    const r = Math.round(Number(nums[0]) + (251 - Number(nums[0])) * f);
    const g = Math.round(Number(nums[1]) + (241 - Number(nums[1])) * f);
    const b = Math.round(Number(nums[2]) + (199 - Number(nums[2])) * f);
    return `rgb(${r}, ${g}, ${b})`;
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
