import { ClearingLine, Point, TetrominoType } from './Types.js';
import { Tetromino } from './Tetromino.js';

export class Board {
  public readonly cols: number = 10;
  public readonly rows: number = 20;
  private grid: (TetrominoType | null)[][] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.grid = Array.from({ length: this.rows }, () => Array<TetrominoType | null>(this.cols).fill(null));
  }

  public getGrid(): (TetrominoType | null)[][] {
    return this.grid;
  }

  public isValidPosition(piece: Tetromino, offsetX: number = 0, offsetY: number = 0, rotationOverride?: number): boolean {
    const blocks = piece.getBlocks(offsetX, offsetY, rotationOverride);
    return blocks.every(block => {
      if (block.x < 0 || block.x >= this.cols || block.y >= this.rows) {
        return false;
      }
      if (block.y < 0) {
        return true;
      }
      return this.grid[block.y][block.x] === null;
    });
  }

  public getGhostY(piece: Tetromino): number {
    let drop = 0;
    while (this.isValidPosition(piece, 0, drop + 1)) {
      drop += 1;
    }
    return piece.y + drop;
  }

  public lockPiece(piece: Tetromino): Point[] {
    const locked: Point[] = [];
    piece.getBlocks().forEach(block => {
      if (block.y >= 0 && block.y < this.rows && block.x >= 0 && block.x < this.cols) {
        this.grid[block.y][block.x] = piece.type;
        locked.push({ x: block.x, y: block.y });
      }
    });
    return locked;
  }

  public findFullLines(): ClearingLine[] {
    const full: ClearingLine[] = [];
    for (let y = 0; y < this.rows; y++) {
      if (this.grid[y].every(cell => cell !== null)) {
        full.push({ y, cells: [...this.grid[y]] });
      }
    }
    return full;
  }

  public removeLines(lineIndices: number[]): void {
    const toRemove = new Set(lineIndices);
    const remaining = this.grid.filter((_, y) => !toRemove.has(y));
    const emptyRows = Array.from({ length: toRemove.size }, () => Array<TetrominoType | null>(this.cols).fill(null));
    this.grid = [...emptyRows, ...remaining];
  }
}
