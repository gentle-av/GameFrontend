export type HeroClassId = 'KNIGHT' | 'RANGER' | 'DWARF' | 'MAGE';

export interface PlayerState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  visionRadius: number;
  heroClass: HeroClassId;
  hasKey: boolean;
  gateKeys: number;
  facingX: number;
}

export interface Point {
  x: number;
  y: number;
}
export type DungeonAction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'WAIT';
export type TileType = 'WALL' | 'FLOOR';
export type VisibilityState = 'HIDDEN' | 'EXPLORED' | 'VISIBLE';
export type EnemyKind = 'SLIME' | 'SKELETON' | 'DEMON' | 'MAGE' | 'GHOST' | 'BOSS';
export type ItemKind =
  | 'POTION'
  | 'SWORD'
  | 'SHIELD'
  | 'KEY'
  | 'GATE_KEY'
  | 'FEAST'
  | 'POISON'
  | 'CURSED_SWORD'
  | 'CURSED_SHIELD'
  | 'CURSED_SEAL';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  scoreValue: number;
  lungeX: number;
  lungeY: number;
  dropsKey?: boolean;
  isFloorBoss?: boolean;
  carriedKeys?: ('KEY' | 'GATE_KEY')[];
}

export interface SecretRoomInfo {
  doorPos: Point;
  cells: Point[];
  isOpen: boolean;
  hasLadderKey: boolean;
}

export interface DungeonCrate {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface DungeonRubble {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface DungeonGate {
  id: number;
  x: number;
  y: number;
  isOpen: boolean;
}

export interface DungeonTrap {
  id: number;
  x: number;
  y: number;
  triggered: boolean;
}

export interface DungeonItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
}

export interface ProjectileEffect {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  startTime: number;
  durationMs: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  startTime: number;
  durationMs: number;
}

export interface FloorPalette {
  tint: string;
  torch: string;
  accent: string;
}

export interface RoomRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type AltarKind = 'BLOOD' | 'BLINDNESS' | 'TIME';

export interface DungeonAltar {
  id: number;
  kind: AltarKind;
  x: number;
  y: number;
  used: boolean;
}

export interface RuneTile {
  order: number;
  x: number;
  y: number;
  activated: boolean;
}

export interface DungeonRunePuzzle {
  id: number;
  room: RoomRect;
  runes: RuneTile[];
  nextOrder: number;
  solved: boolean;
  hintStartTime: number;
}

export interface DungeonArenaTotem {
  id: number;
  x: number;
  y: number;
  room: RoomRect;
  state: 'IDLE' | 'ACTIVE' | 'CLEARED';
  gateIds: number[];
  enemyIds: number[];
}

export interface DungeonCrystal {
  id: number;
  x: number;
  y: number;
  room: RoomRect;
  broken: boolean;
  alerted: boolean;
}

export interface DungeonLogEntry {
  floor: number;
  turn: number;
  text: string;
  color: string;
}
