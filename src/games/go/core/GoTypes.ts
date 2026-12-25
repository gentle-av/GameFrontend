export type StoneColor = 'black' | 'white';
export type CellState = StoneColor | null;
export type BoardSize = 9 | 13 | 19;

export interface GoPoint {
  x: number;
  y: number;
}

export interface GoMoveRecord {
  color: StoneColor;
  vertex: string;
  point: GoPoint | null;
  capturedCount: number;
}
