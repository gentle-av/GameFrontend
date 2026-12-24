import {
  DungeonCrate,
  DungeonGate,
  DungeonItem,
  DungeonRubble,
  EnemyEntity,
  Point,
  RoomRect,
  TileType
} from '../core/Types.js';
import { DungeonPopulator } from './DungeonPopulator.js';

export interface GeneratedFloor {
  tiles: TileType[][];
  playerStart: Point;
  exitPos: Point;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  crates: DungeonCrate[];
  rubble: DungeonRubble[];
  gates: DungeonGate[];
}

export class DungeonGenerator {
  private readonly cols: number;
  private readonly rows: number;
  private populator: DungeonPopulator = new DungeonPopulator();
  private nextObstacleId: number = 5000;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
  }

  public generate(floor: number): GeneratedFloor {
    const tiles: TileType[][] = Array.from({ length: this.rows }, () =>
      Array<TileType>(this.cols).fill('WALL')
    );
    const rooms = this.carveRooms(tiles);
    this.connectRooms(tiles, rooms);
    this.carveBypassCorridors(tiles, rooms);
    this.addRoomPillars(tiles, rooms);
    const playerStart = this.roomCenter(rooms[0]);
    const exitPos = this.roomCenter(rooms[rooms.length - 1]);
    const occupied = new Set<string>([
      `${playerStart.x},${playerStart.y}`,
      `${exitPos.x},${exitPos.y}`
    ]);
    const { rubble, gates, gateKeys } = this.placeCorridorObstacles(
      tiles,
      rooms,
      floor,
      playerStart,
      exitPos,
      occupied
    );
    const { enemies, items, crates } = this.populator.populate(tiles, rooms, floor, occupied);
    return {
      tiles,
      playerStart,
      exitPos,
      enemies,
      items: [...gateKeys, ...items],
      crates,
      rubble,
      gates
    };
  }

  private carveRooms(tiles: TileType[][]): RoomRect[] {
    const rooms: RoomRect[] = [];
    const targetRooms = 11;
    for (let attempt = 0; attempt < 260 && rooms.length < targetRooms; attempt++) {
      const w = 4 + Math.floor(Math.random() * 4);
      const h = 4 + Math.floor(Math.random() * 3);
      const x = 1 + Math.floor(Math.random() * (this.cols - w - 2));
      const y = 1 + Math.floor(Math.random() * (this.rows - h - 2));
      const candidate: RoomRect = { x, y, w, h };
      const overlaps = rooms.some(
        other =>
          candidate.x - 1 < other.x + other.w &&
          candidate.x + candidate.w + 1 > other.x &&
          candidate.y - 1 < other.y + other.h &&
          candidate.y + candidate.h + 1 > other.y
      );
      if (!overlaps) {
        rooms.push(candidate);
        for (let ry = y; ry < y + h; ry++) {
          for (let rx = x; rx < x + w; rx++) {
            tiles[ry][rx] = 'FLOOR';
          }
        }
      }
    }
    if (rooms.length < 2) {
      const fallbackA: RoomRect = { x: 2, y: 2, w: 5, h: 5 };
      const fallbackB: RoomRect = { x: this.cols - 8, y: this.rows - 8, w: 5, h: 5 };
      [fallbackA, fallbackB].forEach(room => {
        for (let ry = room.y; ry < room.y + room.h; ry++) {
          for (let rx = room.x; rx < room.x + room.w; rx++) {
            tiles[ry][rx] = 'FLOOR';
          }
        }
      });
      return [fallbackA, fallbackB];
    }
    rooms.sort((a, b) => a.x - b.x);
    return rooms;
  }

  private connectRooms(tiles: TileType[][], rooms: RoomRect[]): void {
    for (let i = 1; i < rooms.length; i++) {
      const a = this.roomCenter(rooms[i - 1]);
      const b = this.roomCenter(rooms[i]);
      this.carveTunnel(tiles, a, b, i % 2 === 0);
    }
  }

  private carveBypassCorridors(tiles: TileType[][], rooms: RoomRect[]): void {
    if (rooms.length >= 4) {
      this.carveTunnel(tiles, this.roomCenter(rooms[0]), this.roomCenter(rooms[3]), false);
    }
    if (rooms.length >= 7) {
      const midIndex = Math.floor(rooms.length / 2);
      this.carveTunnel(
        tiles,
        this.roomCenter(rooms[midIndex]),
        this.roomCenter(rooms[rooms.length - 1]),
        true
      );
    }
  }

  private placeCorridorObstacles(
    tiles: TileType[][],
    rooms: RoomRect[],
    floor: number,
    playerStart: Point,
    exitPos: Point,
    occupied: Set<string>
  ): { rubble: DungeonRubble[]; gates: DungeonGate[]; gateKeys: DungeonItem[] } {
    const rubble: DungeonRubble[] = [];
    const gates: DungeonGate[] = [];
    const gateKeys: DungeonItem[] = [];
    const roomCells = new Set<string>();
    rooms.forEach(room => {
      for (let ry = room.y; ry < room.y + room.h; ry++) {
        for (let rx = room.x; rx < room.x + room.w; rx++) {
          roomCells.add(`${rx},${ry}`);
        }
      }
    });
    const chokePoints: Point[] = [];
    for (let y = 2; y < this.rows - 2; y++) {
      for (let x = 2; x < this.cols - 2; x++) {
        const key = `${x},${y}`;
        if (tiles[y][x] !== 'FLOOR' || roomCells.has(key) || occupied.has(key)) {
          continue;
        }
        const vertChoke =
          tiles[y - 1][x] === 'WALL' &&
          tiles[y + 1][x] === 'WALL' &&
          tiles[y][x - 1] === 'FLOOR' &&
          tiles[y][x + 1] === 'FLOOR';
        const horizChoke =
          tiles[y][x - 1] === 'WALL' &&
          tiles[y][x + 1] === 'WALL' &&
          tiles[y - 1][x] === 'FLOOR' &&
          tiles[y + 1][x] === 'FLOOR';
        if (vertChoke || horizChoke) {
          chokePoints.push({ x, y });
        }
      }
    }
    const shuffled = chokePoints.sort(() => Math.random() - 0.5);
    const maxRubble = Math.min(2 + Math.floor(floor / 2), 4);
    const maxGates = Math.min(2 + Math.floor(floor / 3), 3);
    const rubbleHp = 10 + floor * 4;
    for (const pt of shuffled) {
      const key = `${pt.x},${pt.y}`;
      if (occupied.has(key)) {
        continue;
      }
      const tooClose = [...rubble, ...gates].some(
        obs => Math.abs(obs.x - pt.x) + Math.abs(obs.y - pt.y) < 4
      );
      if (tooClose) {
        continue;
      }
      if (rubble.length < maxRubble) {
        occupied.add(key);
        rubble.push({
          id: this.nextObstacleId++,
          x: pt.x,
          y: pt.y,
          hp: rubbleHp,
          maxHp: rubbleHp
        });
      }
    }
    const activeBlockers = new Set<string>();
    for (const pt of shuffled) {
      if (gates.length >= maxGates) {
        break;
      }
      const key = `${pt.x},${pt.y}`;
      if (occupied.has(key)) {
        continue;
      }
      const tooClose = [...rubble, ...gates].some(
        obs => Math.abs(obs.x - pt.x) + Math.abs(obs.y - pt.y) < 4
      );
      if (tooClose) {
        continue;
      }
      activeBlockers.add(key);
      const reachableBeforeGate = this.collectReachableCells(tiles, playerStart, activeBlockers);
      activeBlockers.delete(key);
      if (reachableBeforeGate.has(`${exitPos.x},${exitPos.y}`)) {
        continue;
      }
      const keyCandidates: Point[] = [];
      reachableBeforeGate.forEach(cellKey => {
        if (occupied.has(cellKey) || !roomCells.has(cellKey)) {
          return;
        }
        const [cx, cy] = cellKey.split(',').map(Number);
        keyCandidates.push({ x: cx, y: cy });
      });
      if (keyCandidates.length === 0) {
        continue;
      }
      const keySpot = keyCandidates[Math.floor(Math.random() * keyCandidates.length)];
      occupied.add(key);
      occupied.add(`${keySpot.x},${keySpot.y}`);
      gates.push({
        id: this.nextObstacleId++,
        x: pt.x,
        y: pt.y,
        isOpen: false
      });
      gateKeys.push({
        id: this.nextObstacleId++,
        kind: 'GATE_KEY',
        x: keySpot.x,
        y: keySpot.y
      });
    }
    return { rubble, gates, gateKeys };
  }

  private collectReachableCells(
    tiles: TileType[][],
    start: Point,
    blocked: Set<string>
  ): Set<string> {
    const visited = new Set<string>();
    const startKey = `${start.x},${start.y}`;
    if (blocked.has(startKey)) {
      return visited;
    }
    const queue: Point[] = [start];
    visited.add(startKey);
    const dirs: Point[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 }
    ];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const d of dirs) {
        const nx = curr.x + d.x;
        const ny = curr.y + d.y;
        const nKey = `${nx},${ny}`;
        if (
          nx > 0 &&
          nx < this.cols - 1 &&
          ny > 0 &&
          ny < this.rows - 1 &&
          tiles[ny][nx] === 'FLOOR' &&
          !blocked.has(nKey) &&
          !visited.has(nKey)
        ) {
          visited.add(nKey);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    return visited;
  }

  private carveTunnel(tiles: TileType[][], a: Point, b: Point, verticalFirst: boolean): void {
    let cx = a.x;
    let cy = a.y;
    if (verticalFirst) {
      while (cy !== b.y) {
        tiles[cy][cx] = 'FLOOR';
        cy += cy < b.y ? 1 : -1;
      }
      while (cx !== b.x) {
        tiles[cy][cx] = 'FLOOR';
        cx += cx < b.x ? 1 : -1;
      }
    } else {
      while (cx !== b.x) {
        tiles[cy][cx] = 'FLOOR';
        cx += cx < b.x ? 1 : -1;
      }
      while (cy !== b.y) {
        tiles[cy][cx] = 'FLOOR';
        cy += cy < b.y ? 1 : -1;
      }
    }
    tiles[cy][cx] = 'FLOOR';
  }

  private addRoomPillars(tiles: TileType[][], rooms: RoomRect[]): void {
    for (let i = 1; i < rooms.length - 1; i++) {
      const room = rooms[i];
      if (room.w >= 5 && room.h >= 5) {
        const px = room.x + Math.floor(room.w / 2);
        const py = room.y + Math.floor(room.h / 2);
        tiles[py][px] = 'WALL';
      }
    }
  }

  private roomCenter(room: RoomRect): Point {
    const cx = Math.floor(room.x + room.w / 2);
    const cy = Math.floor(room.y + room.h / 2);
    if (room.w >= 5 && room.h >= 5) {
      return { x: cx - 1, y: cy };
    }
    return { x: cx, y: cy };
  }
}
