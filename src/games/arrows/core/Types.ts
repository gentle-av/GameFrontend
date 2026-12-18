export interface Point {
  x: number;
  y: number;
}
export type ArrowDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export type ArrowMechanic = 'NORMAL' | 'LOCKED' | 'KEY' | 'BONUS';

export interface PortalPair {
  id: number;
  entry: Point;
  exit: Point;
  color: string;
}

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
  mechanic: ArrowMechanic;
  palette: ArrowPalette;
  keyColorId?: string;
  state: 'IDLE' | 'ESCAPING' | 'BLOCKED';
  escapeDir: ArrowDirection;
  escapeWaypoints: Point[];
  escapeDistance: number;
  escapeProgress: number;
  blockedProgress: number;
  blockedMaxSteps: number;
  blockedWaypoints: Point[];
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
