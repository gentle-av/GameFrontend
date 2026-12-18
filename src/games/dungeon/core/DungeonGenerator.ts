import { DungeonItem, EnemyEntity, EnemyKind, Point, RoomRect, TileType } from './Types.js';

export interface GeneratedFloor {
  tiles: TileType[][];
  playerStart: Point;
  exitPos: Point;
  enemies: EnemyEntity[];
  items: DungeonItem[];
}

export class DungeonGenerator {
  private readonly cols: number;
  private readonly rows: number;
  private nextEntityId: number = 1;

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
    const exitRoom = rooms[rooms.length - 1];
    const exitPos = this.roomCenter(exitRoom);
    const occupied = new Set<string>([
      `${playerStart.x},${playerStart.y}`,
      `${exitPos.x},${exitPos.y}`
    ]);
    const items: DungeonItem[] = [];
    const hasBoss = floor >= 3;
    if (!hasBoss) {
      const keyRoom = rooms[Math.max(1, Math.floor(rooms.length / 2))];
      const keySpot = this.pickFreeCellInRoom(tiles, keyRoom, occupied);
      occupied.add(`${keySpot.x},${keySpot.y}`);
      items.push({ id: this.nextEntityId++, kind: 'KEY', x: keySpot.x, y: keySpot.y });
    }
    const potionCount = 2 + (floor % 2);
    for (let i = 0; i < potionCount; i++) {
      const room = rooms[1 + ((i * 2) % Math.max(1, rooms.length - 1))];
      const spot = this.pickFreeCellInRoom(tiles, room, occupied);
      occupied.add(`${spot.x},${spot.y}`);
      items.push({ id: this.nextEntityId++, kind: 'POTION', x: spot.x, y: spot.y });
    }
    const gearRoom = rooms[Math.max(1, rooms.length - 2)];
    const gearSpot = this.pickFreeCellInRoom(tiles, gearRoom, occupied);
    occupied.add(`${gearSpot.x},${gearSpot.y}`);
    items.push({
      id: this.nextEntityId++,
      kind: floor % 2 === 1 ? 'SWORD' : 'SHIELD',
      x: gearSpot.x,
      y: gearSpot.y
    });
    const enemies = this.spawnEnemies(tiles, rooms, floor, occupied, hasBoss);
    return { tiles, playerStart, exitPos, enemies, items };
  }

  private carveRooms(tiles: TileType[][]): RoomRect[] {
    const rooms: RoomRect[] = [];
    const targetRooms = 7;
    for (let attempt = 0; attempt < 150 && rooms.length < targetRooms; attempt++) {
      const w = 4 + Math.floor(Math.random() * 3);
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
    if (rooms.length >= 3) {
      this.carveTunnel(tiles, this.roomCenter(rooms[0]), this.roomCenter(rooms[2]), false);
    }
    if (rooms.length >= 5) {
      const midIndex = Math.floor(rooms.length / 2);
      this.carveTunnel(
        tiles,
        this.roomCenter(rooms[midIndex]),
        this.roomCenter(rooms[rooms.length - 1]),
        true
      );
    }
    if (rooms.length >= 4) {
      this.carveTunnel(
        tiles,
        this.roomCenter(rooms[1]),
        this.roomCenter(rooms[rooms.length - 2]),
        false
      );
    }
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

  private pickFreeCellInRoom(tiles: TileType[][], room: RoomRect, occupied: Set<string>): Point {
    const candidates: Point[] = [];
    for (let ry = room.y; ry < room.y + room.h; ry++) {
      for (let rx = room.x; rx < room.x + room.w; rx++) {
        const key = `${rx},${ry}`;
        if (tiles[ry][rx] === 'FLOOR' && !occupied.has(key)) {
          candidates.push({ x: rx, y: ry });
        }
      }
    }
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    return this.roomCenter(room);
  }

  private spawnEnemies(
    tiles: TileType[][],
    rooms: RoomRect[],
    floor: number,
    occupied: Set<string>,
    hasBoss: boolean
  ): EnemyEntity[] {
    const enemies: EnemyEntity[] = [];
    if (hasBoss) {
      const bossRoom = rooms[rooms.length - 1];
      const bossSpot = this.pickFreeCellInRoom(tiles, bossRoom, occupied);
      occupied.add(`${bossSpot.x},${bossSpot.y}`);
      const boss = this.createEnemy('BOSS', bossSpot, floor);
      boss.dropsKey = true;
      enemies.push(boss);
    }
    const totalEnemies = Math.min(8, 2 + floor);
    for (let i = 0; i < totalEnemies; i++) {
      const room = rooms[1 + (i % Math.max(1, rooms.length - 1))];
      const spot = this.pickFreeCellInRoom(tiles, room, occupied);
      const key = `${spot.x},${spot.y}`;
      if (occupied.has(key)) {
        continue;
      }
      occupied.add(key);
      const kind = this.pickEnemyKind(floor, i);
      enemies.push(this.createEnemy(kind, spot, floor));
    }
    return enemies;
  }

  private pickEnemyKind(floor: number, index: number): EnemyKind {
    if (floor === 1) {
      return 'SLIME';
    }
    if (floor === 2) {
      return index % 2 === 0 ? 'SLIME' : 'SKELETON';
    }
    if (floor === 3) {
      if (index % 3 === 2) {
        return 'MAGE';
      }
      return index % 2 === 0 ? 'SKELETON' : 'SLIME';
    }
    if (floor === 4) {
      if (index % 4 === 3) {
        return 'GHOST';
      }
      if (index % 3 === 2) {
        return 'MAGE';
      }
      return index % 2 === 0 ? 'SKELETON' : 'SLIME';
    }
    if (index % 5 === 4) {
      return 'DEMON';
    }
    if (index % 4 === 3) {
      return 'GHOST';
    }
    if (index % 3 === 2) {
      return 'MAGE';
    }
    return index % 2 === 0 ? 'SKELETON' : 'SLIME';
  }

  private createEnemy(kind: EnemyKind, pos: Point, floor: number): EnemyEntity {
    const scale = Math.floor((floor - 1) / 2);
    if (kind === 'BOSS') {
      const hp = 18 + scale * 4;
      return {
        id: this.nextEntityId++,
        kind,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        hp,
        maxHp: hp,
        atk: 5 + scale,
        def: 2 + Math.floor(scale / 2),
        scoreValue: 150 * floor,
        lungeX: 0,
        lungeY: 0
      };
    }
    if (kind === 'DEMON') {
      const hp = 12 + scale * 3;
      return {
        id: this.nextEntityId++,
        kind,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        hp,
        maxHp: hp,
        atk: 5 + scale,
        def: 2 + Math.floor(scale / 2),
        scoreValue: 80 * floor,
        lungeX: 0,
        lungeY: 0
      };
    }
    if (kind === 'GHOST') {
      const hp = 7 + scale * 2;
      return {
        id: this.nextEntityId++,
        kind,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        hp,
        maxHp: hp,
        atk: 4 + scale,
        def: 0,
        scoreValue: 60 * floor,
        lungeX: 0,
        lungeY: 0
      };
    }
    if (kind === 'MAGE') {
      const hp = 6 + scale * 2;
      return {
        id: this.nextEntityId++,
        kind,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        hp,
        maxHp: hp,
        atk: 4 + scale,
        def: 0,
        scoreValue: 55 * floor,
        lungeX: 0,
        lungeY: 0
      };
    }
    if (kind === 'SKELETON') {
      const hp = 8 + scale * 2;
      return {
        id: this.nextEntityId++,
        kind,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        hp,
        maxHp: hp,
        atk: 4 + scale,
        def: 1 + Math.floor(scale / 2),
        scoreValue: 45 * floor,
        lungeX: 0,
        lungeY: 0
      };
    }
    const hp = 5 + scale * 2;
    return {
      id: this.nextEntityId++,
      kind: 'SLIME',
      x: pos.x,
      y: pos.y,
      prevX: pos.x,
      prevY: pos.y,
      hp,
      maxHp: hp,
      atk: 2 + scale,
      def: 0,
      scoreValue: 25 * floor,
      lungeX: 0,
      lungeY: 0
    };
  }
}
