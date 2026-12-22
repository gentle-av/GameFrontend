import { DungeonPopulator } from './DungeonPopulator.js';
export class DungeonGenerator {
    constructor(cols, rows) {
        this.populator = new DungeonPopulator();
        this.cols = cols;
        this.rows = rows;
    }
    generate(floor) {
        const tiles = Array.from({ length: this.rows }, () => Array(this.cols).fill('WALL'));
        const rooms = this.carveRooms(tiles);
        this.connectRooms(tiles, rooms);
        this.carveBypassCorridors(tiles, rooms);
        this.addRoomPillars(tiles, rooms);
        const playerStart = this.roomCenter(rooms[0]);
        const exitPos = this.roomCenter(rooms[rooms.length - 1]);
        const occupied = new Set([
            `${playerStart.x},${playerStart.y}`,
            `${exitPos.x},${exitPos.y}`
        ]);
        const { enemies, items, crates } = this.populator.populate(tiles, rooms, floor, occupied);
        return { tiles, playerStart, exitPos, enemies, items, crates };
    }
    carveRooms(tiles) {
        const rooms = [];
        const targetRooms = 7;
        for (let attempt = 0; attempt < 150 && rooms.length < targetRooms; attempt++) {
            const w = 4 + Math.floor(Math.random() * 3);
            const h = 4 + Math.floor(Math.random() * 3);
            const x = 1 + Math.floor(Math.random() * (this.cols - w - 2));
            const y = 1 + Math.floor(Math.random() * (this.rows - h - 2));
            const candidate = { x, y, w, h };
            const overlaps = rooms.some(other => candidate.x - 1 < other.x + other.w &&
                candidate.x + candidate.w + 1 > other.x &&
                candidate.y - 1 < other.y + other.h &&
                candidate.y + candidate.h + 1 > other.y);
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
            const fallbackA = { x: 2, y: 2, w: 5, h: 5 };
            const fallbackB = { x: this.cols - 8, y: this.rows - 8, w: 5, h: 5 };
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
    connectRooms(tiles, rooms) {
        for (let i = 1; i < rooms.length; i++) {
            const a = this.roomCenter(rooms[i - 1]);
            const b = this.roomCenter(rooms[i]);
            this.carveTunnel(tiles, a, b, i % 2 === 0);
        }
    }
    carveBypassCorridors(tiles, rooms) {
        if (rooms.length >= 3) {
            this.carveTunnel(tiles, this.roomCenter(rooms[0]), this.roomCenter(rooms[2]), false);
        }
        if (rooms.length >= 5) {
            const midIndex = Math.floor(rooms.length / 2);
            this.carveTunnel(tiles, this.roomCenter(rooms[midIndex]), this.roomCenter(rooms[rooms.length - 1]), true);
        }
        if (rooms.length >= 4) {
            this.carveTunnel(tiles, this.roomCenter(rooms[1]), this.roomCenter(rooms[rooms.length - 2]), false);
        }
    }
    carveTunnel(tiles, a, b, verticalFirst) {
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
        }
        else {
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
    addRoomPillars(tiles, rooms) {
        for (let i = 1; i < rooms.length - 1; i++) {
            const room = rooms[i];
            if (room.w >= 5 && room.h >= 5) {
                const px = room.x + Math.floor(room.w / 2);
                const py = room.y + Math.floor(room.h / 2);
                tiles[py][px] = 'WALL';
            }
        }
    }
    roomCenter(room) {
        const cx = Math.floor(room.x + room.w / 2);
        const cy = Math.floor(room.y + room.h / 2);
        if (room.w >= 5 && room.h >= 5) {
            return { x: cx - 1, y: cy };
        }
        return { x: cx, y: cy };
    }
}
//# sourceMappingURL=DungeonGenerator.js.map