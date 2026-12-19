import { PieceColor } from './Types.js';

export class ChessBoardOrientation {
  private orientation: PieceColor = 'w';
  private flipTimerId: number | null = null;
  private onChanged: (orientation: PieceColor) => void;

  constructor(onChanged: (orientation: PieceColor) => void) {
    this.onChanged = onChanged;
  }

  public getOrientation(): PieceColor {
    return this.orientation;
  }

  public isFlipped(): boolean {
    return this.orientation === 'b';
  }

  public setOrientation(color: PieceColor): void {
    this.cancelScheduledFlip();
    if (this.orientation !== color) {
      this.orientation = color;
      this.onChanged(this.orientation);
    }
  }

  public toggle(): PieceColor {
    this.setOrientation(this.orientation === 'w' ? 'b' : 'w');
    return this.orientation;
  }

  public scheduleFlipTo(targetColor: PieceColor, delayMs: number = 220): void {
    this.cancelScheduledFlip();
    if (this.orientation === targetColor) {
      return;
    }
    this.flipTimerId = window.setTimeout(() => {
      this.flipTimerId = null;
      if (this.orientation !== targetColor) {
        this.orientation = targetColor;
        this.onChanged(this.orientation);
      }
    }, delayMs);
  }

  public cancelScheduledFlip(): void {
    if (this.flipTimerId !== null) {
      window.clearTimeout(this.flipTimerId);
      this.flipTimerId = null;
    }
  }
}
