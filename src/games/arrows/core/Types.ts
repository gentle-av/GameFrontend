export interface Point {
  x: number;
  y: number;
}
export type ArrowDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export type ArrowMechanic = 'NORMAL' | 'DOUBLE' | 'LOCKED' | 'KEY' | 'FROZEN';

export interface ArrowPalette {
  id: string;
  main: string;
  light: string;
  dark: string;
}

export interface ArrowEntity {
  id: number;
  cells: Point[];
  headDir: ArrowDirection;
  tailDir: ArrowDirection;
  mechanic: ArrowMechanic;
  palette: ArrowPalette;
  keyColorId?: string;
  frozenHits: number;
  state: 'IDLE' | 'ESCAPING' | 'BLOCKED';
  escapeDir: ArrowDirection;
  escapeDistance: number;
  escapeProgress: number;
  blockedProgress: number;
  blockedMaxSteps: number;
  blockedHitPoint: Point | null;
}

export interface FloatingHint {
  x: number;
  y: number;
  text: string;
  color: string;
  startTime: number;
  durationMs: number;
}
