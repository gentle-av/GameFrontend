export class DungeonPopulator {
    constructor() {
        this.nextEntityId = 1;
    }
    populate(tiles, rooms, floor, occupied, secretRoom = null) {
        const items = [];
        const hasBoss = floor >= 6;
        const keyInSecret = Boolean(secretRoom && secretRoom.hasLadderKey);
        if (!hasBoss && !keyInSecret) {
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
        const crates = this.spawnCrates(tiles, rooms, floor, occupied);
        if (secretRoom) {
            this.populateSecretRoom(secretRoom, floor, occupied, items, crates);
        }
        const enemies = this.spawnEnemies(tiles, rooms, floor, occupied, hasBoss, keyInSecret);
        return { enemies, items, crates };
    }
    populateSecretRoom(secretRoom, floor, occupied, items, crates) {
        const freeCells = secretRoom.cells.filter(c => !occupied.has(`${c.x},${c.y}`));
        if (freeCells.length === 0) {
            return;
        }
        const mainSpot = freeCells[0];
        occupied.add(`${mainSpot.x},${mainSpot.y}`);
        if (secretRoom.hasLadderKey) {
            items.push({ id: this.nextEntityId++, kind: 'KEY', x: mainSpot.x, y: mainSpot.y });
        }
        else {
            const rarePool = ['SWORD', 'SHIELD', 'FEAST', 'GATE_KEY'];
            const kind = rarePool[Math.floor(Math.random() * rarePool.length)];
            items.push({ id: this.nextEntityId++, kind, x: mainSpot.x, y: mainSpot.y });
        }
        if (freeCells.length >= 2) {
            const secondSpot = freeCells[1];
            occupied.add(`${secondSpot.x},${secondSpot.y}`);
            if (Math.random() < 0.55) {
                const maxHp = 8 + floor * 2;
                crates.push({
                    id: this.nextEntityId++,
                    x: secondSpot.x,
                    y: secondSpot.y,
                    hp: maxHp,
                    maxHp
                });
            }
            else {
                items.push({ id: this.nextEntityId++, kind: 'POTION', x: secondSpot.x, y: secondSpot.y });
            }
        }
    }
    spawnCrates(tiles, rooms, floor, occupied) {
        const crates = [];
        const crateCount = floor >= 2 ? 2 : 1;
        const maxHp = 8 + floor * 3;
        for (let i = 0; i < crateCount; i++) {
            const roomIdx = 1 + ((i * 3 + 1) % Math.max(1, rooms.length - 1));
            const room = rooms[roomIdx];
            const spot = this.pickCrateCellInRoom(tiles, room, occupied);
            if (!spot) {
                continue;
            }
            occupied.add(`${spot.x},${spot.y}`);
            crates.push({
                id: this.nextEntityId++,
                x: spot.x,
                y: spot.y,
                hp: maxHp,
                maxHp
            });
        }
        return crates;
    }
    pickCrateCellInRoom(tiles, room, occupied) {
        const candidates = [];
        for (let ry = room.y; ry < room.y + room.h; ry++) {
            for (let rx = room.x; rx < room.x + room.w; rx++) {
                const key = `${rx},${ry}`;
                if (tiles[ry][rx] !== 'FLOOR' || occupied.has(key)) {
                    continue;
                }
                const touchesCorridor = rx === room.x ||
                    rx === room.x + room.w - 1 ||
                    ry === room.y ||
                    ry === room.y + room.h - 1;
                if (!touchesCorridor) {
                    candidates.push({ x: rx, y: ry });
                }
            }
        }
        if (candidates.length === 0) {
            return null;
        }
        return candidates[Math.floor(Math.random() * candidates.length)];
    }
    pickFreeCellInRoom(tiles, room, occupied) {
        const candidates = [];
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
        const cx = Math.floor(room.x + room.w / 2);
        const cy = Math.floor(room.y + room.h / 2);
        return room.w >= 5 && room.h >= 5 ? { x: cx - 1, y: cy } : { x: cx, y: cy };
    }
    spawnEnemies(tiles, rooms, floor, occupied, hasBoss, keyInSecret) {
        const enemies = [];
        if (hasBoss) {
            const bossRoom = rooms[rooms.length - 1];
            const bossSpot = this.pickFreeCellInRoom(tiles, bossRoom, occupied);
            occupied.add(`${bossSpot.x},${bossSpot.y}`);
            const boss = this.createEnemy('BOSS', bossSpot, floor);
            boss.dropsKey = !keyInSecret;
            boss.isFloorBoss = true;
            enemies.push(boss);
        }
        const totalEnemies = Math.min(26, 5 + Math.floor(floor * 1.5));
        const roomSpan = Math.max(1, rooms.length - 1);
        for (let i = 0; i < totalEnemies; i++) {
            const room = rooms[1 + ((i + Math.floor(i / roomSpan)) % roomSpan)];
            const spot = this.pickFreeCellInRoom(tiles, room, occupied);
            const key = `${spot.x},${spot.y}`;
            if (occupied.has(key)) {
                continue;
            }
            occupied.add(key);
            const kind = this.pickEnemyKind(floor, i);
            enemies.push(this.createEnemy(kind, spot, floor));
        }
        if (!hasBoss && enemies.length > 0) {
            let chief = enemies[0];
            for (const candidate of enemies) {
                if (candidate.scoreValue >= chief.scoreValue) {
                    chief = candidate;
                }
            }
            chief.isFloorBoss = true;
            chief.hp += 2;
            chief.maxHp += 2;
            chief.scoreValue = Math.round(chief.scoreValue * 1.5);
        }
        return enemies;
    }
    pickEnemyKind(floor, index) {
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
    createEnemy(kind, pos, floor) {
        const scale = Math.floor((floor - 1) / 3);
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
                atk: 3 + scale,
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
                atk: 3 + scale,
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
//# sourceMappingURL=DungeonPopulator.js.map