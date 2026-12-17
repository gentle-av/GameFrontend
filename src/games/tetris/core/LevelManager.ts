import { TetrominoType } from './Types.js';

export class LevelManager {
  private level: number = 1;
  private lines: number = 0;
  private bag: TetrominoType[] = [];

  public reset(): void {
    this.level = 1;
    this.lines = 0;
    this.bag = [];
  }

  public addClearedLines(count: number): number {
    if (count <= 0) {
      return 0;
    }
    const basePoints = [0, 100, 300, 500, 800];
    const gained = (basePoints[count] ?? 800) * this.level;
    this.lines += count;
    this.level = Math.floor(this.lines / 10) + 1;
    return gained;
  }

  public getLevel(): number {
    return this.level;
  }

  public getLines(): number {
    return this.lines;
  }

  public getDropInterval(): number {
    const speed = Math.min(18, 1.45 + (this.level - 1) * 0.65);
    return 1000 / speed;
  }

  public nextPieceType(): TetrominoType {
    if (this.bag.length === 0) {
      this.refillBag();
    }
    return this.bag.pop()!;
  }

  private refillBag(): void {
    const types: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = types[i];
      types[i] = types[j];
      types[j] = temp;
    }
    this.bag = types;
  }
}
