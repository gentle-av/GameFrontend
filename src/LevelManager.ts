import { LevelPalette } from './Types.js';

export class LevelManager {
  private level: number = 1;
  private maxSnakeLength: number = 10;
  private baseSpeedMs: number = 240;
  private speedStepMs: number = 50;
  private minSpeedMs: number = 45;
  private palettes: LevelPalette[] = [
    { head: '#fe8019', body: '#d65d0e' },
    { head: '#b8bb26', body: '#98971a' },
    { head: '#83a598', body: '#458588' },
    { head: '#d3869b', body: '#b16286' },
    { head: '#8ec07c', body: '#689d6a' },
    { head: '#fabd2f', body: '#d79921' }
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
