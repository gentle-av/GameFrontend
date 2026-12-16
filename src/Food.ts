import { Point } from './Types.js';
import { Snake } from './Snake.js';

export class Food {
  private position: Point = { x: 0, y: 0 };
  private tileCount: number;

  constructor(tileCount: number) {
    this.tileCount = tileCount;
  }

  public spawn(snake: Snake): void {
    let candidate: Point;
    do {
      candidate = {
        x: Math.floor(Math.random() * this.tileCount),
        y: Math.floor(Math.random() * this.tileCount)
      };
    } while (snake.occupies(candidate));
    this.position = candidate;
  }

  public getPosition(): Point {
    return this.position;
  }
}
