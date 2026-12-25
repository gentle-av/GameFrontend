export interface Point {
  x: number;
  y: number;
}
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export type ArtifactKind = 'POISON' | 'SPEED' | 'SLOW' | 'SHIELD';

export interface SnakeArtifact {
  kind: ArtifactKind;
  position: Point;
  expiresAt: number;
}

export interface MovingWallWarning {
  from: Point;
  to: Point;
  triggerAt: number;
}

export interface SnakePortalPair {
  id: number;
  entry: Point;
  exit: Point;
  color: string;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  startTime: number;
  durationMs: number;
}

export interface LevelPalette {
  head: string;
  body: string;
  stripe: string;
  accent: string;
}
