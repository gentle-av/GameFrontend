import { Direction, Point } from './Types.js';

export class Snake {
  private segments: Point[] = [];
  private pathHistory: Point[] = [];
  private direction: Direction = 'RIGHT';
  private nextDirection: Direction = 'RIGHT';
  private growPending: boolean = false;
  private growingThisTick: boolean = false;
  private stepCount: number = 0;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.segments = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    this.rebuildPathHistory();
    this.direction = 'RIGHT';
    this.nextDirection = 'RIGHT';
    this.growPending = false;
    this.growingThisTick = false;
    this.stepCount = 0;
  }

  public shrink(amount: number): void {
    const targetLen = Math.max(2, this.segments.length - amount);
    this.segments = this.segments.slice(0, targetLen);
    this.growPending = false;
    this.growingThisTick = false;
    this.trimPathHistory();
  }

  private rebuildPathHistory(): void {
    this.pathHistory = this.segments.map(segment => ({ ...segment }));
    const tail = this.segments[this.segments.length - 1];
    const beforeTail = this.segments[this.segments.length - 2] ?? tail;
    this.pathHistory.push({
      x: tail.x + (tail.x - beforeTail.x),
      y: tail.y + (tail.y - beforeTail.y)
    });
  }

  public trimToInitialLength(): void {
    this.segments = this.segments.slice(0, 3);
    this.growPending = false;
    this.growingThisTick = false;
    this.trimPathHistory();
  }

  private trimPathHistory(): void {
    const maxNodes = this.segments.length + 4;
    if (this.pathHistory.length > maxNodes) {
      this.pathHistory = this.pathHistory.slice(0, maxNodes);
    }
  }

  public setDirection(requested: Direction): 'ACCEPTED' | 'IGNORED' | 'REVERSE_PENALTY' {
    if (requested === this.direction || requested === this.nextDirection) {
      return 'IGNORED';
    }
    const isOpposite =
      (requested === 'UP' && this.direction === 'DOWN') ||
      (requested === 'DOWN' && this.direction === 'UP') ||
      (requested === 'LEFT' && this.direction === 'RIGHT') ||
      (requested === 'RIGHT' && this.direction === 'LEFT');
    if (isOpposite) {
      return 'REVERSE_PENALTY';
    }
    this.nextDirection = requested;
    return 'ACCEPTED';
  }

  public getNextHead(): Point {
    const head = { ...this.segments[0] };
    if (this.nextDirection === 'UP') head.y -= 1;
    if (this.nextDirection === 'DOWN') head.y += 1;
    if (this.nextDirection === 'LEFT') head.x -= 1;
    if (this.nextDirection === 'RIGHT') head.x += 1;
    return head;
  }

  public move(overrideHead?: Point): void {
    this.direction = this.nextDirection;
    const head = overrideHead ? { ...overrideHead } : this.getNextHead();
    this.segments.unshift(head);
    this.pathHistory.unshift({ ...head });
    this.stepCount += 1;
    if (this.growPending) {
      this.growPending = false;
      this.growingThisTick = true;
    } else {
      this.growingThisTick = false;
      this.segments.pop();
    }
    this.trimPathHistory();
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

  public getStepCount(): number {
    return this.stepCount;
  }

  public getSegments(): Point[] {
    return this.segments;
  }

  public getVisualLength(progress: number): number {
    const t = Math.min(1, Math.max(0, progress));
    if (this.growingThisTick) {
      return this.segments.length - 1 + t;
    }
    return this.segments.length;
  }

  public getInterpolatedSegments(progress: number): Point[] {
    const t = Math.min(1, Math.max(0, progress));
    if (this.pathHistory.length < 2) {
      return this.segments.map(segment => ({ ...segment }));
    }
    const currentHead = this.pathHistory[0];
    const prevHead = this.pathHistory[1];
    const headJumped = Math.hypot(currentHead.x - prevHead.x, currentHead.y - prevHead.y) > 1.5;
    const animatedHead: Point = headJumped
      ? { ...currentHead }
      : {
        x: prevHead.x + (currentHead.x - prevHead.x) * t,
        y: prevHead.y + (currentHead.y - prevHead.y) * t
      };
    const track: Point[] = [animatedHead, ...this.pathHistory.slice(1)];
    const result: Point[] = [animatedHead];
    let targetDistance = 1;
    let accumulated = 0;
    for (let i = 0; i < track.length - 1 && result.length < this.segments.length; i++) {
      const start = track[i];
      const end = track[i + 1];
      const segLen = Math.hypot(end.x - start.x, end.y - start.y);
      if (segLen === 0) {
        continue;
      }
      if (segLen > 1.5) {
        while (accumulated + 1 >= targetDistance && result.length < this.segments.length) {
          result.push({ ...end });
          targetDistance += 1;
        }
        accumulated += 1;
        continue;
      }
      while (accumulated + segLen >= targetDistance && result.length < this.segments.length) {
        const localT = (targetDistance - accumulated) / segLen;
        result.push({
          x: start.x + (end.x - start.x) * localT,
          y: start.y + (end.y - start.y) * localT
        });
        targetDistance += 1;
      }
      accumulated += segLen;
    }
    while (result.length < this.segments.length) {
      const last = result[result.length - 1];
      result.push({ ...last });
    }
    if (this.growingThisTick && result.length >= 2) {
      const beforeTail = result[result.length - 2];
      const tail = result[result.length - 1];
      const ease = 1 - Math.pow(1 - t, 2);
      result[result.length - 1] = {
        x: beforeTail.x + (tail.x - beforeTail.x) * ease,
        y: beforeTail.y + (tail.y - beforeTail.y) * ease
      };
    }
    return result;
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
