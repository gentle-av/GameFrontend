import { Direction, Point } from './Types.js';

export class Snake {
  private segments: Point[] = [];
  private previousSegments: Point[] = [];
  private direction: Direction = 'RIGHT';
  private nextDirection: Direction = 'RIGHT';
  private growPending: boolean = false;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.segments = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    this.previousSegments = this.segments.map(segment => ({ ...segment }));
    this.direction = 'RIGHT';
    this.nextDirection = 'RIGHT';
    this.growPending = false;
  }

  public trimToInitialLength(): void {
    this.segments = this.segments.slice(0, 3);
    this.previousSegments = this.previousSegments.slice(0, 3);
    this.growPending = false;
  }

  public setDirection(requested: Direction): void {
    const isOpposite =
      (requested === 'UP' && this.direction === 'DOWN') ||
      (requested === 'DOWN' && this.direction === 'UP') ||
      (requested === 'LEFT' && this.direction === 'RIGHT') ||
      (requested === 'RIGHT' && this.direction === 'LEFT');
    if (isOpposite) {
      this.reverse();
      return;
    }
    this.nextDirection = requested;
  }

  private reverse(): void {
    this.segments.reverse();
    this.previousSegments = this.segments.map(segment => ({ ...segment }));
    if (this.segments.length < 2) {
      return;
    }
    const head = this.segments[0];
    const neck = this.segments[1];
    let newDirection: Direction = this.direction;
    if (head.x > neck.x) newDirection = 'RIGHT';
    if (head.x < neck.x) newDirection = 'LEFT';
    if (head.y > neck.y) newDirection = 'DOWN';
    if (head.y < neck.y) newDirection = 'UP';
    this.direction = newDirection;
    this.nextDirection = newDirection;
  }

  public getNextHead(): Point {
    const head = { ...this.segments[0] };
    if (this.nextDirection === 'UP') head.y -= 1;
    if (this.nextDirection === 'DOWN') head.y += 1;
    if (this.nextDirection === 'LEFT') head.x -= 1;
    if (this.nextDirection === 'RIGHT') head.x += 1;
    return head;
  }

  public move(): void {
    this.previousSegments = this.segments.map(segment => ({ ...segment }));
    this.direction = this.nextDirection;
    const head = this.getNextHead();
    this.segments.unshift(head);
    if (this.growPending) {
      this.growPending = false;
      const tail = this.previousSegments[this.previousSegments.length - 1];
      this.previousSegments.push({ ...tail });
    } else {
      this.segments.pop();
    }
  }

  public grow(): void {
    this.growPending = true;
  }

  public getHead(): Point {
    return this.segments[0];
  }

  public getDirection(): Direction {
    return this.direction;
  }

  public getSegments(): Point[] {
    return this.segments;
  }

  public getInterpolatedSegments(progress: number): Point[] {
    const t = Math.min(1, Math.max(0, progress));
    return this.segments.map((current, index) => {
      const prev = this.previousSegments[index] ?? current;
      return {
        x: prev.x + (current.x - prev.x) * t,
        y: prev.y + (current.y - prev.y) * t
      };
    });
  }

  public getLength(): number {
    return this.segments.length;
  }

  public occupies(point: Point): boolean {
    return this.segments.some(segment => segment.x === point.x && segment.y === point.y);
  }

  public checkSelfCollision(head: Point): boolean {
    const bodyWithoutTail = this.growPending ? this.segments : this.segments.slice(0, -1);
    return bodyWithoutTail.some(segment => segment.x === head.x && segment.y === head.y);
  }
}
