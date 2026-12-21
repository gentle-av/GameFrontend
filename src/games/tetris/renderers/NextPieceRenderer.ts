import { Tetromino } from '../core/Tetromino.js';
import { TetrominoType } from '../core/Types.js';
import { PieceRenderer } from './PieceRenderer.js';

export class NextPieceRenderer {
  private pieceRenderer: PieceRenderer;

  constructor(pieceRenderer: PieceRenderer) {
    this.pieceRenderer = pieceRenderer;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    canvasSize: number,
    type: TetrominoType,
    phase: number
  ): void {
    ctx.clearRect(0, 0, canvasSize, canvasSize);
    const previewCell = canvasSize / 4.6;
    const temp = new Tetromino(type, 0, 0);
    const blocks = temp.getLocalBlocks();
    const minX = Math.min(...blocks.map(b => b.x));
    const maxX = Math.max(...blocks.map(b => b.x));
    const minY = Math.min(...blocks.map(b => b.y));
    const maxY = Math.max(...blocks.map(b => b.y));
    const spanX = maxX - minX + 1;
    const spanY = maxY - minY + 1;
    const offsetX = (4.6 - spanX) / 2 - minX;
    const offsetY = (4.6 - spanY) / 2 - minY;
    const centered = blocks.map(b => ({ x: b.x + offsetX, y: b.y + offsetY }));
    this.pieceRenderer.renderPieceBlocks(
      ctx,
      centered,
      type,
      previewCell,
      phase,
      1.1,
      0,
      true
    );
  }
}
