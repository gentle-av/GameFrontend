import { LevelPalette } from './Types.js';

export class LevelManager {
  private level: number = 1;
  private maxSnakeLength: number = 20;
  private baseSpeedMs: number = 240;
  private speedStepMs: number = 12;
  private minSpeedMs: number = 45;
  private palettes: LevelPalette[] = [
    { head: '#fe8019', body: '#d65d0e', stripe: '#fabd2f', accent: '#fbf1c7' },
    { head: '#b8bb26', body: '#98971a', stripe: '#8ec07c', accent: '#fabd2f' },
    { head: '#83a598', body: '#458588', stripe: '#8ec07c', accent: '#d3869b' },
    { head: '#d3869b', body: '#b16286', stripe: '#fb4934', accent: '#fabd2f' },
    { head: '#8ec07c', body: '#689d6a', stripe: '#b8bb26', accent: '#fe8019' },
    { head: '#fabd2f', body: '#d79921', stripe: '#fb4934', accent: '#fbf1c7' }
  ];
  private currentPaletteIndex: number = 0;

  constructor() {
    this.pickRandomPalette();
  }

  public reset(): void {
    this.level = 1;
    this.pickRandomPalette();
  }

  public nextLevel(): void {
    this.level += 1;
    this.pickRandomPalette();
  }

  private pickRandomPalette(): void {
    if (this.palettes.length <= 1) {
      this.currentPaletteIndex = 0;
      return;
    }
    let nextIndex = this.currentPaletteIndex;
    while (nextIndex === this.currentPaletteIndex) {
      nextIndex = Math.floor(Math.random() * this.palettes.length);
    }
    this.currentPaletteIndex = nextIndex;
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
    return this.palettes[this.currentPaletteIndex];
  }
}
