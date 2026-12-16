import { LevelPalette } from './Types.js';

export class LevelManager {
  private level: number = 1;
  private maxSnakeLength: number = 5;
  private baseSpeedMs: number = 240;
  private speedStepMs: number = 12;
  private minSpeedMs: number = 45;
  private palettes: LevelPalette[] = [
    { head: '#fb923c', body: '#f97316' },
    { head: '#4ade80', body: '#22c55e' },
    { head: '#38bdf8', body: '#0ea5e9' },
    { head: '#c084fc', body: '#a855f7' },
    { head: '#f472b6', body: '#ec4899' },
    { head: '#facc15', body: '#eab308' }
  ];

  public reset(): void {
    this.level = 1;
  }

  public nextLevel(): void {
    this.level += 1;
  }

  public getLevel(): number {
    return this.level;
  }

  public getMaxSnakeLength(): number {
    return this.maxSnakeLength;
  }

  public getTickInterval(): number {
    const calculated = this.baseSpeedMs - (this.level - 1) * this.speedStepMs;
    return Math.max(this.minSpeedMs, calculated);
  }

  public getPalette(): LevelPalette {
    const index = (this.level - 1) % this.palettes.length;
    return this.palettes[index];
  }
}
