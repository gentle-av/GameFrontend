export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export interface Point {
  x: number;
  y: number;
}

export interface PiecePalette {
  main: string;
  light: string;
  dark: string;
  accent: string;
}

export interface ClearingLine {
  y: number;
  cells: (TetrominoType | null)[];
}
