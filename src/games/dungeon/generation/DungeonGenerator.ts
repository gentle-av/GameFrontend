import {
  DungeonAltar,
  DungeonArenaTotem,
  DungeonCrate,
  DungeonCrystal,
  DungeonGate,
  DungeonItem,
  DungeonRubble,
  DungeonRunePuzzle,
  DungeonTrap,
  EnemyEntity,
  Point,
  RoomRect,
  SecretRoomInfo,
  TileType
} from '../core/Types.js';
import { DungeonPopulator } from './DungeonPopulator.js';
import { RoomEventPopulator } from './RoomEventPopulator.js';

export interface GeneratedFloor {
  tiles: TileType[][];
  playerStart: Point;
  exitPos: Point;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  crates: DungeonCrate[];
  rubble: DungeonRubble[];
  gates: DungeonGate[];
  traps: DungeonTrap[];
  altars: DungeonAltar[];
  runePuzzles: DungeonRunePuzzle[];
  arenaTotems: DungeonArenaTotem[];
  crystals: DungeonCrystal[];
  secretRoom: SecretRoomInfo | null;
}

export class DungeonGenerator {
  private cols: number;
  private rows: number;
  private populator: DungeonPopulator;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.populator = new DungeonPopulator();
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
    const secretRoom = this.carveSecretRoom(tiles, rooms, floor, occupied);
    const { rubble, gates, gateKeys } = this.placeCorridorObstacles(
      tiles,
      rooms,
      floor,
      playerStart,
      exitPos,
      occupied
    );
    const traps = this.placeTimedTraps(tiles, rooms, floor, playerStart, occupied);
    const eventPopulator = new RoomEventPopulator();
    const { altars, runePuzzles, arenaTotems, crystals } = eventPopulator.populate(
      tiles,
      rooms,
      floor,
      occupied,
      gateKeys,
      [],
      gates,
      traps
    );
    const { enemies, items, crates } = this.populator.populate(
      tiles,
      rooms,
      floor,
      occupied,
      secretRoom
    );
    if (floor % 3 === 0) {
      this.placeCursedSeals(tiles, rooms, floor, occupied, items);
    }
    const allItems = [...gateKeys, ...items];
    return {
      tiles,
      playerStart,
      exitPos,
      enemies,
      items: allItems,
      crates,
      rubble,
      gates,
      traps,
      altars,
      runePuzzles,
      arenaTotems,
      crystals,
      secretRoom
    };
  }

  private carveSecretRoom(
    tiles: TileType[][],
    rooms: RoomRect[],
    floor: number,
    occupied: Set<string>
  ): SecretRoomInfo | null {
    const candidates: Array<{ door: Point; cells: Point[] }> = [];
    for (let i = 1; i < rooms.length - 1; i++) {
      const room = rooms[i];
      for (let rx = room.x + 1; rx < room.x + room.w - 1; rx++) {
        this.tryCollectSecretCandidate(tiles, rx, room.y - 1, 0, -1, candidates);
        this.tryCollectSecretCandidate(tiles, rx, room.y + room.h, 0, 1, candidates);
      }
      for (let ry = room.y + 1; ry < room.y + room.h - 1; ry++) {
        this.tryCollectSecretCandidate(tiles, room.x - 1, ry, -1, 0, candidates);
        this.tryCollectSecretCandidate(tiles, room.x + room.w, ry, 1, 0, candidates);
      }
    }
    if (candidates.length === 0) {
      return null;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    for (const cell of chosen.cells) {
      tiles[cell.y][cell.x] = 'FLOOR';
    }
    occupied.add(`${chosen.door.x},${chosen.door.y}`);
    const stashPos = chosen.cells[chosen.cells.length - 1];
    occupied.add(`${stashPos.x},${stashPos.y}`);
    const hasLadderKey = floor % 2 === 1 || Math.random() < 0.65;
    return {
      doorPos: chosen.door,
      cells: chosen.cells,
      isOpen: false,
      hasLadderKey
    };
  }

  private tryCollectSecretCandidate(
    tiles: TileType[][],
    doorX: number,
    doorY: number,
    dx: number,
    dy: number,
    out: Array<{ door: Point; cells: Point[] }>
  ): void {
    const c1x = doorX + dx;
    const c1y = doorY + dy;
    const c2x = doorX + dx * 2;
    const c2y = doorY + dy * 2;
    const checkPoints: Point[] = [
      { x: doorX, y: doorY },
      { x: c1x, y: c1y },
      { x: c2x, y: c2y }
    ];
    for (const pt of checkPoints) {
      if (pt.x < 2 || pt.y < 2 || pt.x >= this.cols - 2 || pt.y >= this.rows - 2) {
        return;
      }
      if (tiles[pt.y][pt.x] !== 'WALL') {
        return;
      }
    }
    const perpX = dy !== 0 ? 1 : 0;
    const perpY = dx !== 0 ? 1 : 0;
    const sideChecks: Point[] = [
      { x: c1x + perpX, y: c1y + perpY },
      { x: c1x - perpX, y: c1y - perpY },
      { x: c2x + perpX, y: c2y + perpY },
      { x: c2x - perpX, y: c2y - perpY },
      { x: c2x + dx, y: c2y + dy }
    ];
    for (const pt of sideChecks) {
      if (tiles[pt.y][pt.x] !== 'WALL') {
        return;
      }
    }
    out.push({
      door: { x: doorX, y: doorY },
      cells: [
        { x: c1x, y: c1y },
        { x: c2x, y: c2y }
      ]
    });
  }

  private placeTimedTraps(
    tiles: TileType[][],
    rooms: RoomRect[],
    floor: number,
    playerStart: Point,
    occupied: Set<string>
  ): DungeonTrap[] {
    if (floor % 3 !== 0) {
      return [];
    }
    const traps: DungeonTrap[] = [];
    const candidates: Point[] = [];
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        if (tiles[y][x] !== 'FLOOR' || occupied.has(`${x},${y}`)) {
          continue;
        }
        if (Math.hypot(x - playerStart.x, y - playerStart.y) < 4) {
          continue;
        }
        const inRoom = rooms.some(
          r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
        );
        if (!inRoom) {
          candidates.push({ x, y });
        }
      }
    }
    const shuffled = candidates.sort(() => Math.random() - 0.5);
    const trapCount = Math.min(shuffled.length, 2 + Math.floor(floor / 6));
    for (let i = 0; i < trapCount; i++) {
      const pos = shuffled[i];
      occupied.add(`${pos.x},${pos.y}`);
      traps.push({
        id: 5000 + i,
        x: pos.x,
        y: pos.y,
        triggered: false
      });
    }
    return traps;
  }

  private placeCursedSeals(
    tiles: TileType[][],
    rooms: RoomRect[],
    floor: number,
    occupied: Set<string>,
    items: DungeonItem[]
  ): void {
    const candidates: Point[] = [];
    for (let i = 1; i < rooms.length - 1; i++) {
      const room = rooms[i];
      for (let ry = room.y; ry < room.y + room.h; ry++) {
        for (let rx = room.x; rx < room.x + room.w; rx++) {
          if (tiles[ry][rx] === 'FLOOR' && !occupied.has(`${rx},${ry}`)) {
            candidates.push({ x: rx, y: ry });
          }
        }
      }
    }
    const shuffled = candidates.sort(() => Math.random() - 0.5);
    const sealCount = Math.min(shuffled.length, 1 + Math.floor(floor / 6));
    for (let i = 0; i < sealCount; i++) {
      const pos = shuffled[i];
      occupied.add(`${pos.x},${pos.y}`);
      items.push({
        id: 9000 + i,
        kind: 'CURSED_SEAL',
        x: pos.x,
        y: pos.y
      });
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
    const corridorChokes: Point[] = [];
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        if (tiles[y][x] !== 'FLOOR') {
          continue;
        }
        const key = `${x},${y}`;
        if (occupied.has(key)) {
          continue;
        }
        if (
          Math.hypot(x - playerStart.x, y - playerStart.y) < 3.5 ||
          Math.hypot(x - exitPos.x, y - exitPos.y) < 2.5
        ) {
          continue;
        }
        const inRoom = rooms.some(
          r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
        );
        if (inRoom) {
          continue;
        }
        const nWall = tiles[y - 1][x] === 'WALL';
        const sWall = tiles[y + 1][x] === 'WALL';
        const wWall = tiles[y][x - 1] === 'WALL';
        const eWall = tiles[y][x + 1] === 'WALL';
        if ((nWall && sWall && !wWall && !eWall) || (wWall && eWall && !nWall && !sWall)) {
          corridorChokes.push({ x, y });
        }
      }
    }
    const shuffled = corridorChokes.sort(() => Math.random() - 0.5);
    const chosen: Point[] = [];
    for (const pt of shuffled) {
      if (chosen.every(c => Math.hypot(c.x - pt.x, c.y - pt.y) >= 4)) {
        chosen.push(pt);
      }
    }
    const maxObstacles = Math.min(chosen.length, 3 + Math.floor(floor / 2));
    const baseHp = 10 + floor * 2;
    let nextId = 1;
    for (let i = 0; i < maxObstacles; i++) {
      const pos = chosen[i];
      if (i % 2 === 0 && gates.length < 2) {
        const keySpot = this.findReachableKeySpot(
          tiles,
          playerStart,
          pos,
          gates,
          rubble,
          occupied
        );
        if (keySpot) {
          occupied.add(`${pos.x},${pos.y}`);
          occupied.add(`${keySpot.x},${keySpot.y}`);
          gates.push({
            id: nextId++,
            x: pos.x,
            y: pos.y,
            isOpen: false
          });
          gateKeys.push({
            id: 2000 + nextId,
            kind: 'GATE_KEY',
            x: keySpot.x,
            y: keySpot.y
          });
          continue;
        }
      }
      occupied.add(`${pos.x},${pos.y}`);
      rubble.push({
        id: nextId++,
        x: pos.x,
        y: pos.y,
        hp: baseHp,
        maxHp: baseHp
      });
    }
    return { rubble, gates, gateKeys };
  }

  private findReachableKeySpot(
    tiles: TileType[][],
    start: Point,
    newGate: Point,
    existingGates: DungeonGate[],
    existingRubble: DungeonRubble[],
    occupied: Set<string>
  ): Point | null {
    const blocked = new Set<string>([
      `${newGate.x},${newGate.y}`,
      ...existingGates.map(g => `${g.x},${g.y}`),
      ...existingRubble.map(r => `${r.x},${r.y}`)
    ]);
    const visited = new Set<string>([`${start.x},${start.y}`]);
    const queue: Point[] = [start];
    const reachable: Point[] = [];
    const dirs: Point[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 }
    ];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const dir of dirs) {
        const nx = curr.x + dir.x;
        const ny = curr.y + dir.y;
        const key = `${nx},${ny}`;
        if (
          nx < 1 ||
          nx >= this.cols - 1 ||
          ny < 1 ||
          ny >= this.rows - 1 ||
          visited.has(key) ||
          blocked.has(key)
        ) {
          continue;
        }
        if (tiles[ny][nx] === 'FLOOR') {
          visited.add(key);
          queue.push({ x: nx, y: ny });
          if (!occupied.has(key) && Math.hypot(nx - start.x, ny - start.y) >= 2.5) {
            reachable.push({ x: nx, y: ny });
          }
        }
      }
    }
    if (reachable.length === 0) {
      return null;
    }
    return reachable[Math.floor(Math.random() * reachable.length)];
  }

  private carveRooms(tiles: TileType[][]): RoomRect[] {
    const rooms: RoomRect[] = [];
    const targetRooms = 11;
    const maxAttempts = 80;
    for (let attempt = 0; attempt < maxAttempts && rooms.length < targetRooms; attempt++) {
      const w = Math.floor(Math.random() * 4) + 4;
      const h = Math.floor(Math.random() * 3) + 4;
      const x = Math.floor(Math.random() * (this.cols - w - 2)) + 1;
      const y = Math.floor(Math.random() * (this.rows - h - 2)) + 1;
      const candidate: RoomRect = { x, y, w, h };
      const overlaps = rooms.some(
        room =>
          candidate.x - 1 < room.x + room.w &&
          candidate.x + candidate.w + 1 > room.x &&
          candidate.y - 1 < room.y + room.h &&
          candidate.y + candidate.h + 1 > room.y
      );
      if (!overlaps) {
        this.carveRoom(tiles, candidate);
        rooms.push(candidate);
      }
    }
    if (rooms.length < 2) {
      const fallbackA: RoomRect = { x: 2, y: 2, w: 6, h: 5 };
      const fallbackB: RoomRect = { x: this.cols - 9, y: this.rows - 8, w: 6, h: 5 };
      this.carveRoom(tiles, fallbackA);
      this.carveRoom(tiles, fallbackB);
      rooms.push(fallbackA, fallbackB);
    }
    return rooms;
  }

  private carveRoom(tiles: TileType[][], room: RoomRect): void {
    for (let ry = room.y; ry < room.y + room.h; ry++) {
      for (let rx = room.x; rx < room.x + room.w; rx++) {
        tiles[ry][rx] = 'FLOOR';
      }
    }
  }

  private connectRooms(tiles: TileType[][], rooms: RoomRect[]): void {
    for (let i = 1; i < rooms.length; i++) {
      const prev = this.roomCenter(rooms[i - 1]);
      const curr = this.roomCenter(rooms[i]);
      if (Math.random() < 0.5) {
        this.carveHorizontalTunnel(tiles, prev.x, curr.x, prev.y);
        this.carveVerticalTunnel(tiles, prev.y, curr.y, curr.x);
      } else {
        this.carveVerticalTunnel(tiles, prev.y, curr.y, prev.x);
        this.carveHorizontalTunnel(tiles, prev.x, curr.x, curr.y);
      }
    }
  }

  private carveBypassCorridors(tiles: TileType[][], rooms: RoomRect[]): void {
    if (rooms.length < 3) {
      return;
    }
    const extraLinks = Math.max(2, Math.floor(rooms.length / 3));
    for (let i = 0; i < extraLinks; i++) {
      const idxA = Math.floor(Math.random() * rooms.length);
      let idxB = (idxA + 2 + Math.floor(Math.random() * Math.max(1, rooms.length - 3))) % rooms.length;
      if (idxA === idxB) {
        idxB = (idxA + 1) % rooms.length;
      }
      const centerA = this.roomCenter(rooms[idxA]);
      const centerB = this.roomCenter(rooms[idxB]);
      if (Math.random() < 0.5) {
        this.carveHorizontalTunnel(tiles, centerA.x, centerB.x, centerA.y);
        this.carveVerticalTunnel(tiles, centerA.y, centerB.y, centerB.x);
      } else {
        this.carveVerticalTunnel(tiles, centerA.y, centerB.y, centerA.x);
        this.carveHorizontalTunnel(tiles, centerA.x, centerB.x, centerB.y);
      }
    }
  }

  private addRoomPillars(tiles: TileType[][], rooms: RoomRect[]): void {
    for (let i = 1; i < rooms.length - 1; i++) {
      const room = rooms[i];
      if (room.w >= 6 && room.h >= 5 && Math.random() < 0.55) {
        const center = this.roomCenter(room);
        tiles[center.y][center.x] = 'WALL';
      }
    }
  }

  private carveHorizontalTunnel(
    tiles: TileType[][],
    x1: number,
    x2: number,
    y: number
  ): void {
    const start = Math.min(x1, x2);
    const end = Math.max(x1, x2);
    for (let x = start; x <= end; x++) {
      tiles[y][x] = 'FLOOR';
    }
  }

  private carveVerticalTunnel(
    tiles: TileType[][],
    y1: number,
    y2: number,
    x: number
  ): void {
    const start = Math.min(y1, y2);
    const end = Math.max(y1, y2);
    for (let y = start; y <= end; y++) {
      tiles[y][x] = 'FLOOR';
    }
  }

  private roomCenter(room: RoomRect): Point {
    return {
      x: Math.floor(room.x + room.w / 2),
      y: Math.floor(room.y + room.h / 2)
    };
  }
}
