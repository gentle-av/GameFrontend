import { Point } from './Types.js';
import { Snake } from './Snake.js';

export class Food {
  private position: Point = { x: 0, y: 0 };
  private tileCount: number;

  constructor(tileCount: number) {
    this.tileCount = tileCount;
  }

  public spawn(snake: Snake, blocked: Point[] = []): void {
    let candidate: Point;
    let guard = 0;
    do {
      candidate = {
        x: Math.floor(Math.random() * this.tileCount),
        y: Math.floor(Math.random() * this.tileCount)
      };
      guard += 1;
    } while (
      guard < 500 &&
      (snake.occupies(candidate) ||
        blocked.some(cell => cell.x === candidate.x && cell.y === candidate.y))
    );
    this.position = candidate;
  }

  public getPosition(): Point {
    return this.position;
  }
}
