export class RoomEventPopulator {
    constructor() {
        this.nextEventId = 30000;
    }
    populate(tiles, rooms, floor, occupied, items, enemies, gates, traps) {
        const altars = [];
        const runePuzzles = [];
        const arenaTotems = [];
        const crystals = [];
        const busyCells = new Set(occupied);
        items.forEach(it => busyCells.add(`${it.x},${it.y}`));
        enemies.forEach(en => busyCells.add(`${en.x},${en.y}`));
        gates.forEach(g => busyCells.add(`${g.x},${g.y}`));
        traps.forEach(t => busyCells.add(`${t.x},${t.y}`));
        const middleRooms = rooms.slice(1, Math.max(1, rooms.length - 1));
        const shuffledRooms = [...middleRooms].sort(() => Math.random() - 0.5);
        const targetEvents = Math.min(shuffledRooms.length, floor >= 4 ? 3 : 2);
        for (let i = 0; i < shuffledRooms.length && altars.length + runePuzzles.length + arenaTotems.length + crystals.length < targetEvents; i++) {
            const room = shuffledRooms[i];
            if (altars.length === 0) {
                const altar = this.createAltarInRoom(tiles, room, floor, occupied, busyCells);
                if (altar) {
                    altars.push(altar);
                    continue;
                }
            }
            const challengeRoll = (floor + i) % 3;
            if (challengeRoll === 0) {
                const puzzle = this.createRunePuzzleInRoom(tiles, room, occupied, busyCells);
                if (puzzle) {
                    runePuzzles.push(puzzle);
                    continue;
                }
            }
            else if (challengeRoll === 1) {
                const totem = this.createArenaTotemInRoom(tiles, room, occupied, busyCells);
                if (totem) {
                    arenaTotems.push(totem);
                    continue;
                }
            }
            else {
                const crystal = this.createCrystalInRoom(tiles, room, occupied, busyCells);
                if (crystal) {
                    crystals.push(crystal);
                    continue;
                }
            }
            const fallbackAltar = this.createAltarInRoom(tiles, room, floor, occupied, busyCells);
            if (fallbackAltar) {
                altars.push(fallbackAltar);
            }
        }
        return { altars, runePuzzles, arenaTotems, crystals };
    }
    getRoomFreeCells(tiles, room, busyCells) {
        const interior = [];
        const border = [];
        for (let ry = room.y; ry < room.y + room.h; ry++) {
            for (let rx = room.x; rx < room.x + room.w; rx++) {
                const key = `${rx},${ry}`;
                if (tiles[ry][rx] !== 'FLOOR' || busyCells.has(key)) {
                    continue;
                }
                const isBorder = rx === room.x ||
                    rx === room.x + room.w - 1 ||
                    ry === room.y ||
                    ry === room.y + room.h - 1;
                if (!isBorder) {
                    interior.push({ x: rx, y: ry });
                }
                else {
                    border.push({ x: rx, y: ry });
                }
            }
        }
        return [...interior, ...border];
    }
    createAltarInRoom(tiles, room, floor, occupied, busyCells) {
        const cells = this.getRoomFreeCells(tiles, room, busyCells);
        if (cells.length === 0) {
            return null;
        }
        const spot = cells[0];
        const pool = floor % 3 === 0 ? ['BLOOD', 'BLINDNESS', 'TIME'] : ['BLOOD', 'BLINDNESS'];
        const kind = pool[Math.floor(Math.random() * pool.length)];
        const key = `${spot.x},${spot.y}`;
        occupied.add(key);
        busyCells.add(key);
        return {
            id: this.nextEventId++,
            kind,
            x: spot.x,
            y: spot.y,
            used: false
        };
    }
    createRunePuzzleInRoom(tiles, room, occupied, busyCells) {
        const candidates = this.getRoomFreeCells(tiles, room, busyCells);
        if (candidates.length < 3) {
            return null;
        }
        const shuffled = candidates.sort(() => Math.random() - 0.5);
        const chosen = [];
        for (const pt of shuffled) {
            if (chosen.length >= 3) {
                break;
            }
            const farEnough = chosen.every(c => Math.abs(c.x - pt.x) + Math.abs(c.y - pt.y) >= 2);
            if (farEnough) {
                chosen.push(pt);
            }
        }
        if (chosen.length < 3) {
            return null;
        }
        const runes = chosen.map((pt, idx) => {
            const key = `${pt.x},${pt.y}`;
            occupied.add(key);
            busyCells.add(key);
            return {
                order: idx + 1,
                x: pt.x,
                y: pt.y,
                activated: false
            };
        });
        return {
            id: this.nextEventId++,
            room,
            runes,
            nextOrder: 1,
            solved: false,
            hintStartTime: 0
        };
    }
    createArenaTotemInRoom(tiles, room, occupied, busyCells) {
        const entrances = this.findRoomEntrances(tiles, room);
        if (entrances.length === 0 || entrances.length > 3) {
            return null;
        }
        const cells = this.getRoomFreeCells(tiles, room, busyCells);
        if (cells.length < 3) {
            return null;
        }
        const spot = cells[0];
        const key = `${spot.x},${spot.y}`;
        occupied.add(key);
        busyCells.add(key);
        return {
            id: this.nextEventId++,
            x: spot.x,
            y: spot.y,
            room,
            state: 'IDLE',
            gateIds: [],
            enemyIds: []
        };
    }
    createCrystalInRoom(tiles, room, occupied, busyCells) {
        const cells = this.getRoomFreeCells(tiles, room, busyCells);
        if (cells.length === 0) {
            return null;
        }
        const spot = cells[0];
        const key = `${spot.x},${spot.y}`;
        occupied.add(key);
        busyCells.add(key);
        return {
            id: this.nextEventId++,
            x: spot.x,
            y: spot.y,
            room,
            broken: false,
            alerted: false
        };
    }
    findRoomEntrances(tiles, room) {
        const entrances = [];
        const rows = tiles.length;
        const cols = tiles[0]?.length ?? 0;
        for (let rx = room.x; rx < room.x + room.w; rx++) {
            if (room.y - 1 > 0 && tiles[room.y - 1][rx] === 'FLOOR') {
                entrances.push({ x: rx, y: room.y - 1 });
            }
            if (room.y + room.h < rows - 1 && tiles[room.y + room.h][rx] === 'FLOOR') {
                entrances.push({ x: rx, y: room.y + room.h });
            }
        }
        for (let ry = room.y; ry < room.y + room.h; ry++) {
            if (room.x - 1 > 0 && tiles[ry][room.x - 1] === 'FLOOR') {
                entrances.push({ x: room.x - 1, y: ry });
            }
            if (room.x + room.w < cols - 1 && tiles[ry][room.x + room.w] === 'FLOOR') {
                entrances.push({ x: room.x + room.w, y: ry });
            }
        }
        return entrances;
    }
}
//# sourceMappingURL=RoomEventPopulator.js.map