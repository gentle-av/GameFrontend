import { PIECE_PALETTES } from '../core/Tetromino.js';
import { TetrominoType } from '../core/Types.js';
import { PieceRenderer } from './PieceRenderer.js';

export class LineClearRenderer {
  private pieceRenderer: PieceRenderer;

  constructor(pieceRenderer: PieceRenderer) {
    this.pieceRenderer = pieceRenderer;
  }

  public render(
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
      this.pieceRenderer.drawSingleBlock(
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
    const flashGrad = ctx.createLinearGradient(
      0,
      lineY * cellSize,
      cols * cellSize,
      (lineY + 1) * cellSize
    );
    flashGrad.addColorStop(0, 'rgba(251, 241, 199, 0)');
    flashGrad.addColorStop(0.5, `rgba(251, 241, 199, ${flashAlpha})`);
    flashGrad.addColorStop(1, 'rgba(251, 241, 199, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, lineY * cellSize, cols * cellSize, cellSize);
    ctx.restore();
  }
}
