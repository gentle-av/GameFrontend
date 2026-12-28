export class RoomEventResolver {
    constructor() {
        this.nextId = 40000;
    }
    handlePlayerStep(ctx, now) {
        this.checkRoomEntryTriggers(ctx, now);
        this.handleAltarStep(ctx, now);
        this.handleRuneStep(ctx, now);
        this.handleArenaTotemStep(ctx, now);
    }
    updateArenaProgress(ctx, now) {
        const aliveIds = new Set(ctx.enemies.map(e => e.id));
        for (const totem of ctx.arenaTotems) {
            if (totem.state !== 'ACTIVE') {
                continue;
            }
            const remaining = totem.enemyIds.filter(id => aliveIds.has(id));
            if (remaining.length > 0) {
                continue;
            }
            totem.state = 'CLEARED';
            const gateIdSet = new Set(totem.gateIds);
            for (let i = ctx.gates.length - 1; i >= 0; i--) {
                if (gateIdSet.has(ctx.gates[i].id)) {
                    ctx.gates.splice(i, 1);
                }
            }
            ctx.addScore(90 * ctx.floor);
            ctx.onArenaLockSound?.();
            ctx.onFloatingText(totem.x, totem.y, 'АРЕНА ПРОЙДЕНА!', '#b8bb26', now);
            const rewardSpot = this.findFreeCellInRoom(ctx.tiles, totem.room, ctx);
            if (rewardSpot) {
                ctx.items.push({
                    id: this.nextId++,
                    kind: 'GATE_KEY',
                    x: rewardSpot.x,
                    y: rewardSpot.y
                });
            }
            const secondSpot = this.findFreeCellInRoom(ctx.tiles, totem.room, ctx);
            if (secondSpot) {
                ctx.items.push({
                    id: this.nextId++,
                    kind: 'POTION',
                    x: secondSpot.x,
                    y: secondSpot.y
                });
            }
        }
    }
    hitCrystalByPlayer(crystal, ctx, now) {
        if (crystal.broken) {
            return;
        }
        crystal.broken = true;
        ctx.onCrystalBreakSound?.();
        const bonus = 65 * ctx.floor;
        ctx.addScore(bonus);
        ctx.onFloatingText(crystal.x, crystal.y, `КРИСТАЛЛ ВАШ! +${bonus}`, '#8ec07c', now);
        const rewardKind = Math.random() < 0.65 ? 'FEAST' : 'SWORD';
        ctx.items.push({
            id: this.nextId++,
            kind: rewardKind,
            x: crystal.x,
            y: crystal.y
        });
    }
    hitCrystalByEnemy(crystal, ctx, now) {
        if (crystal.broken) {
            return;
        }
        crystal.broken = true;
        ctx.onCrystalBreakSound?.();
        ctx.onFloatingText(crystal.x, crystal.y, 'ВРАГ РАЗБИЛ КРИСТАЛЛ!', '#fb4934', now);
    }
    checkRoomEntryTriggers(ctx, now) {
        const px = ctx.player.x;
        const py = ctx.player.y;
        for (const puzzle of ctx.runePuzzles) {
            if (!puzzle.solved && puzzle.hintStartTime === 0 && this.isInsideRoom(px, py, puzzle.room)) {
                puzzle.hintStartTime = now;
                ctx.onFloatingText(px, py, 'ЗАПОМНИТЕ ПОРЯДОК РУН!', '#83a598', now);
            }
        }
        for (const crystal of ctx.crystals) {
            if (!crystal.broken && !crystal.alerted && this.isInsideRoom(px, py, crystal.room)) {
                crystal.alerted = true;
                ctx.onFloatingText(crystal.x, crystal.y, 'РАЗБЕЙТЕ КРИСТАЛЛ ПЕРВЫМ!', '#fabd2f', now);
                this.spawnCrystalRaider(crystal, ctx);
            }
        }
    }
    spawnCrystalRaider(crystal, ctx) {
        const candidates = [];
        for (let ry = crystal.room.y; ry < crystal.room.y + crystal.room.h; ry++) {
            for (let rx = crystal.room.x; rx < crystal.room.x + crystal.room.w; rx++) {
                if (ctx.tiles[ry][rx] !== 'FLOOR') {
                    continue;
                }
                const distCrystal = Math.abs(rx - crystal.x) + Math.abs(ry - crystal.y);
                const distPlayer = Math.abs(rx - ctx.player.x) + Math.abs(ry - ctx.player.y);
                if (distCrystal >= 2 && distPlayer >= 2 && !this.isCellBlocked(rx, ry, ctx)) {
                    candidates.push({ x: rx, y: ry });
                }
            }
        }
        if (candidates.length === 0) {
            return;
        }
        const spot = candidates[Math.floor(Math.random() * candidates.length)];
        const scale = Math.floor((ctx.floor - 1) / 3);
        const hp = 6 + scale * 2;
        ctx.enemies.push({
            id: this.nextId++,
            kind: 'SKELETON',
            x: spot.x,
            y: spot.y,
            prevX: spot.x,
            prevY: spot.y,
            hp,
            maxHp: hp,
            atk: 3 + scale,
            def: 1,
            scoreValue: 40 * ctx.floor,
            lungeX: 0,
            lungeY: 0
        });
    }
    handleAltarStep(ctx, now) {
        const altar = ctx.altars.find(a => !a.used && a.x === ctx.player.x && a.y === ctx.player.y);
        if (!altar) {
            return;
        }
        altar.used = true;
        ctx.onAltarSound?.();
        if (altar.kind === 'BLOOD') {
            const cost = Math.max(1, Math.floor(ctx.player.hp * 0.3));
            ctx.player.hp = Math.max(1, ctx.player.hp - cost);
            if (Math.random() < 0.5) {
                ctx.player.atk += 1;
                ctx.onFloatingText(altar.x, altar.y, `АЛТАРЬ КРОВИ: -${cost} HP • +1 АТК`, '#fb4934', now);
            }
            else {
                ctx.player.def += 1;
                ctx.onFloatingText(altar.x, altar.y, `АЛТАРЬ КРОВИ: -${cost} HP • +1 ЗАЩ`, '#fb4934', now);
            }
            return;
        }
        if (altar.kind === 'BLINDNESS') {
            ctx.player.visionRadius = Math.max(2.6, Number((ctx.player.visionRadius - 1.5).toFixed(1)));
            const keyItem = ctx.items.find(it => it.kind === 'KEY') ?? ctx.items.find(it => it.kind === 'GATE_KEY');
            const target = keyItem ? { x: keyItem.x, y: keyItem.y } : ctx.exitPos;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const tx = target.x + dx;
                    const ty = target.y + dy;
                    if (ctx.visibility[ty]?.[tx] === 'HIDDEN') {
                        ctx.visibility[ty][tx] = 'EXPLORED';
                    }
                }
            }
            ctx.onFloatingText(altar.x, altar.y, keyItem ? 'АЛТАРЬ СЛЕПОТЫ: КЛЮЧ ОТКРЫТ НА КАРТЕ!' : 'АЛТАРЬ СЛЕПОТЫ: ВЫХОД ОТКРЫТ!', '#d3869b', now);
            return;
        }
        ctx.addTimeSeconds(30);
        ctx.onFloatingText(altar.x, altar.y, 'АЛТАРЬ ВРЕМЕНИ: +30С • ЗАСАДА!', '#fabd2f', now);
        for (let i = 0; i < 2; i++) {
            const spot = this.findNearbyFreeCell(altar.x, altar.y, ctx);
            if (!spot) {
                break;
            }
            const scale = Math.floor((ctx.floor - 1) / 3);
            const hp = 7 + scale * 2;
            ctx.enemies.push({
                id: this.nextId++,
                kind: 'SKELETON',
                x: spot.x,
                y: spot.y,
                prevX: spot.x,
                prevY: spot.y,
                hp,
                maxHp: hp,
                atk: 3 + scale,
                def: 1,
                scoreValue: 35 * ctx.floor,
                lungeX: 0,
                lungeY: 0
            });
        }
    }
    handleRuneStep(ctx, now) {
        for (const puzzle of ctx.runePuzzles) {
            if (puzzle.solved) {
                continue;
            }
            const stepped = puzzle.runes.find(r => r.x === ctx.player.x && r.y === ctx.player.y);
            if (!stepped) {
                continue;
            }
            if (stepped.activated) {
                continue;
            }
            if (stepped.order === puzzle.nextOrder) {
                stepped.activated = true;
                puzzle.nextOrder += 1;
                ctx.onRuneSound?.(true);
                if (puzzle.nextOrder > puzzle.runes.length) {
                    puzzle.solved = true;
                    const bonus = 80 * ctx.floor;
                    ctx.addScore(bonus);
                    ctx.onFloatingText(stepped.x, stepped.y, `РУНЫ РЕШЕНЫ! +${bonus}`, '#b8bb26', now);
                    const rewardSpot = this.findFreeCellInRoom(ctx.tiles, puzzle.room, ctx);
                    if (rewardSpot) {
                        const rewardPool = ['FEAST', 'SWORD', 'SHIELD'];
                        const kind = rewardPool[Math.floor(Math.random() * rewardPool.length)];
                        ctx.items.push({
                            id: this.nextId++,
                            kind,
                            x: rewardSpot.x,
                            y: rewardSpot.y
                        });
                    }
                }
                else {
                    ctx.onFloatingText(stepped.x, stepped.y, `РУНА ${stepped.order}/3`, '#83a598', now);
                }
            }
            else {
                puzzle.runes.forEach(r => {
                    r.activated = false;
                });
                puzzle.nextOrder = 1;
                puzzle.hintStartTime = now;
                ctx.onRuneSound?.(false);
                ctx.onFloatingText(stepped.x, stepped.y, 'НЕВЕРНЫЙ ПОРЯДОК РУН!', '#fb4934', now);
            }
        }
    }
    handleArenaTotemStep(ctx, now) {
        const totem = ctx.arenaTotems.find(t => t.state === 'IDLE' && t.x === ctx.player.x && t.y === ctx.player.y);
        if (!totem) {
            return;
        }
        const entrances = this.findRoomEntrances(ctx.tiles, totem.room);
        if (entrances.length === 0) {
            return;
        }
        totem.state = 'ACTIVE';
        totem.gateIds = [];
        totem.enemyIds = [];
        for (const ent of entrances) {
            if (ent.x === ctx.player.x && ent.y === ctx.player.y) {
                continue;
            }
            const gateId = this.nextId++;
            totem.gateIds.push(gateId);
            ctx.gates.push({
                id: gateId,
                x: ent.x,
                y: ent.y,
                isOpen: false
            });
        }
        const waveCount = ctx.floor >= 4 ? 3 : 2;
        const scale = Math.floor((ctx.floor - 1) / 3);
        for (let i = 0; i < waveCount; i++) {
            const spot = this.findFreeCellInRoom(ctx.tiles, totem.room, ctx);
            if (!spot) {
                break;
            }
            const enemyId = this.nextId++;
            const kind = i === 0 && ctx.floor >= 2 ? 'SKELETON' : 'SLIME';
            const hp = (kind === 'SKELETON' ? 7 : 5) + scale * 2;
            totem.enemyIds.push(enemyId);
            ctx.enemies.push({
                id: enemyId,
                kind,
                x: spot.x,
                y: spot.y,
                prevX: spot.x,
                prevY: spot.y,
                hp,
                maxHp: hp,
                atk: (kind === 'SKELETON' ? 3 : 2) + scale,
                def: kind === 'SKELETON' ? 1 : 0,
                scoreValue: 35 * ctx.floor,
                lungeX: 0,
                lungeY: 0
            });
        }
        ctx.onArenaLockSound?.();
        ctx.onFloatingText(totem.x, totem.y, 'АРЕНА ЗАПЕРТА! ПОБЕДИТЕ ВРАГОВ!', '#fe8019', now);
    }
    isInsideRoom(x, y, room) {
        return x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h;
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
    findFreeCellInRoom(tiles, room, ctx) {
        const candidates = [];
        for (let ry = room.y; ry < room.y + room.h; ry++) {
            for (let rx = room.x; rx < room.x + room.w; rx++) {
                if (tiles[ry][rx] === 'FLOOR' && !this.isCellBlocked(rx, ry, ctx)) {
                    candidates.push({ x: rx, y: ry });
                }
            }
        }
        if (candidates.length === 0) {
            return null;
        }
        return candidates[Math.floor(Math.random() * candidates.length)];
    }
    findNearbyFreeCell(cx, cy, ctx) {
        for (let radius = 1; radius <= 3; radius++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    const nx = cx + dx;
                    const ny = cy + dy;
                    if (ctx.tiles[ny]?.[nx] === 'FLOOR' && !this.isCellBlocked(nx, ny, ctx)) {
                        return { x: nx, y: ny };
                    }
                }
            }
        }
        return null;
    }
    isCellBlocked(x, y, ctx) {
        if (ctx.player.x === x && ctx.player.y === y) {
            return true;
        }
        if (ctx.exitPos.x === x && ctx.exitPos.y === y) {
            return true;
        }
        if (ctx.enemies.some(e => e.x === x && e.y === y)) {
            return true;
        }
        if (ctx.items.some(i => i.x === x && i.y === y)) {
            return true;
        }
        if (ctx.gates.some(g => g.x === x && g.y === y && !g.isOpen)) {
            return true;
        }
        return false;
    }
}
//# sourceMappingURL=RoomEventResolver.js.map