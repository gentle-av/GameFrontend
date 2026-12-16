export interface Point {
  x: number;
  y: number;
}
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface LevelPalette {
  head: string;
  body: string;
  stripe: string;
  accent: string;
}
