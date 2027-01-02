import { getTimeControlPreset } from '../core/ChessTimeControls.js';
import { PieceColor, TimeControlPreset } from '../core/Types.js';

export class ChessClockController {
  private preset: TimeControlPreset = getTimeControlPreset('unlimited');
  private whiteMs: number = 0;
  private blackMs: number = 0;
  private activeSide: PieceColor | null = null;
  private lastTickAt: number = 0;
  private started: boolean = false;
  private paused: boolean = false;
  private flagged: boolean = false;

  public configure(presetId: string): void {
    this.preset = getTimeControlPreset(presetId);
    this.reset();
  }

  public getPreset(): TimeControlPreset {
    return this.preset;
  }

  public isEnabled(): boolean {
    return this.preset.category !== 'UNLIMITED';
  }

  public reset(): void {
    this.whiteMs = this.preset.initialMs;
    this.blackMs = this.preset.initialMs;
    this.activeSide = null;
    this.lastTickAt = 0;
    this.started = false;
    this.paused = false;
    this.flagged = false;
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) {
      return;
    }
    const now = performance.now();
    if (paused) {
      this.syncElapsed(now);
      this.paused = true;
    } else {
      this.paused = false;
      this.lastTickAt = now;
    }
  }

  public startSide(side: PieceColor, now: number = performance.now()): void {
    if (!this.isEnabled() || this.flagged) {
      return;
    }
    this.started = true;
    this.activeSide = side;
    this.lastTickAt = now;
  }

  public onMoveCommitted(movedSide: PieceColor, nextSide: PieceColor, now: number = performance.now()): void {
    if (!this.isEnabled() || this.flagged) {
      return;
    }
    if (this.started && this.activeSide === movedSide) {
      this.syncElapsed(now);
      if (this.flagged) {
        return;
      }
      if (this.preset.perMoveMs) {
        if (movedSide === 'w') {
          this.whiteMs = this.preset.perMoveMs;
        } else {
          this.blackMs = this.preset.perMoveMs;
        }
      } else if (this.preset.incrementMs > 0) {
        if (movedSide === 'w') {
          this.whiteMs += this.preset.incrementMs;
        } else {
          this.blackMs += this.preset.incrementMs;
        }
      }
    }
    this.started = true;
    this.activeSide = nextSide;
    this.lastTickAt = now;
  }

  public stop(): void {
    this.activeSide = null;
    this.started = false;
  }

  public tick(now: number = performance.now()): PieceColor | null {
    if (!this.isEnabled() || !this.started || this.paused || this.flagged || !this.activeSide) {
      return null;
    }
    this.syncElapsed(now);
    if (this.whiteMs <= 0) {
      this.whiteMs = 0;
      this.flagged = true;
      this.activeSide = null;
      return 'w';
    }
    if (this.blackMs <= 0) {
      this.blackMs = 0;
      this.flagged = true;
      this.activeSide = null;
      return 'b';
    }
    return null;
  }

  public getState(): {
    enabled: boolean;
    whiteMs: number;
    blackMs: number;
    activeSide: PieceColor | null;
    isDaily: boolean;
  } {
    return {
      enabled: this.isEnabled(),
      whiteMs: this.whiteMs,
      blackMs: this.blackMs,
      activeSide: this.activeSide,
      isDaily: this.preset.category === 'DAILY'
    };
  }

  private syncElapsed(now: number): void {
    if (!this.started || this.paused || !this.activeSide || this.lastTickAt <= 0) {
      return;
    }
    const delta = Math.max(0, now - this.lastTickAt);
    this.lastTickAt = now;
    if (this.activeSide === 'w') {
      this.whiteMs = Math.max(0, this.whiteMs - delta);
    } else {
      this.blackMs = Math.max(0, this.blackMs - delta);
    }
  }
}
