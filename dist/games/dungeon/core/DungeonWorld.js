import { DungeonGenerator } from './DungeonGenerator.js';
export class DungeonWorld {
    constructor() {
        this.cols = 28;
        this.rows = 18;
        this.visionRadius = 4.6;
        this.tiles = [];
        this.visibility = [];
        this.enemies = [];
        this.items = [];
        this.exitPos = { x: 0, y: 0 };
        this.floor = 1;
        this.score = 0;
        this.turnCount = 0;
        this.isDead = false;
        this.playerLunge = { x: 0, y: 0 };
        this.floatingTexts = [];
        this.palettes = [
            { tint: '#fe8019', torch: '#fabd2f', accent: '#fbf1c7' },
            { tint: '#b8bb26', torch: '#8ec07c', accent: '#fabd2f' },
            { tint: '#83a598', torch: '#8ec07c', accent: '#d3869b' },
            { tint: '#d3869b', torch: '#fb4934', accent: '#fabd2f' },
            { tint: '#fabd2f', torch: '#fe8019', accent: '#fbf1c7' }
        ];
        this.projectiles = [];
        this.nextDropId = 10000;
        this.generator = new DungeonGenerator(this.cols, this.rows);
        this.player = this.createInitialPlayer();
        this.reset();
    }
    createInitialPlayer() {
        return {
            x: 1,
            y: 1,
            prevX: 1,
            prevY: 1,
            hp: 20,
            maxHp: 20,
            atk: 4,
            def: 1,
            hasKey: false,
            facingX: 1
        };
    }
    reset() {
        this.floor = 1;
        this.score = 0;
        this.turnCount = 0;
        this.isDead = false;
        this.floatingTexts = [];
        this.projectiles = [];
        this.player = this.createInitialPlayer();
        this.buildFloor();
    }
    buildFloor() {
        const generated = this.generator.generate(this.floor);
        this.tiles = generated.tiles;
        this.exitPos = generated.exitPos;
        this.enemies = generated.enemies;
        this.items = generated.items;
        this.player.x = generated.playerStart.x;
        this.player.y = generated.playerStart.y;
        this.player.prevX = generated.playerStart.x;
        this.player.prevY = generated.playerStart.y;
        this.player.hasKey = false;
        this.playerLunge = { x: 0, y: 0 };
        this.visibility = Array.from({ length: this.rows }, () => Array(this.cols).fill('HIDDEN'));
        this.updateVisibility();
    }
    performAction(action, now) {
        if (this.isDead) {
            return false;
        }
        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
        this.playerLunge = { x: 0, y: 0 };
        this.enemies.forEach(enemy => {
            enemy.prevX = enemy.x;
            enemy.prevY = enemy.y;
            enemy.lungeX = 0;
            enemy.lungeY = 0;
        });
        if (action === 'WAIT') {
            this.turnCount += 1;
            this.addFloatingText(this.player.x, this.player.y, '...', '#a89984', now);
            this.processEnemyTurns(now);
            this.updateVisibility();
            return true;
        }
        const deltaMap = {
            UP: { x: 0, y: -1 },
            DOWN: { x: 0, y: 1 },
            LEFT: { x: -1, y: 0 },
            RIGHT: { x: 1, y: 0 }
        };
        const delta = deltaMap[action];
        if (delta.x !== 0) {
            this.player.facingX = delta.x;
        }
        const targetX = this.player.x + delta.x;
        const targetY = this.player.y + delta.y;
        const targetEnemy = this.enemies.find(enemy => enemy.x === targetX && enemy.y === targetY);
        if (targetEnemy) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.45, y: delta.y * 0.45 };
            this.attackEnemy(targetEnemy, now);
            this.processEnemyTurns(now);
            this.updateVisibility();
            return true;
        }
        if (!this.isWalkable(targetX, targetY)) {
            return false;
        }
        this.turnCount += 1;
        this.player.x = targetX;
        this.player.y = targetY;
        this.collectItemAt(targetX, targetY, now);
        if (targetX === this.exitPos.x && targetY === this.exitPos.y) {
            if (this.player.hasKey) {
                this.updateVisibility();
                return true;
            }
            this.addFloatingText(targetX, targetY, 'НУЖЕН КЛЮЧ', '#fabd2f', now);
        }
        this.processEnemyTurns(now);
        this.updateVisibility();
        return true;
    }
    completeFloorDescent(now) {
        this.advanceFloor(now);
    }
    isReadyToDescend() {
        return (!this.isDead &&
            this.player.hasKey &&
            this.player.x === this.exitPos.x &&
            this.player.y === this.exitPos.y);
    }
    attackEnemy(enemy, now) {
        const damage = Math.max(1, this.player.atk - enemy.def);
        enemy.hp -= damage;
        this.addFloatingText(enemy.x, enemy.y, `-${damage}`, '#fabd2f', now);
        if (enemy.hp <= 0) {
            this.score += enemy.scoreValue;
            this.enemies = this.enemies.filter(item => item.id !== enemy.id);
            this.addFloatingText(enemy.x, enemy.y, `+${enemy.scoreValue}`, '#b8bb26', now);
            if (enemy.dropsKey) {
                this.dropBossLoot(enemy.x, enemy.y, now);
            }
        }
    }
    dropBossLoot(x, y, now) {
        this.items = this.items.filter(item => !(item.x === x && item.y === y));
        this.items.push({ id: this.nextDropId++, kind: 'KEY', x, y });
        this.addFloatingText(x, y, 'КЛЮЧ ВЫПАЛ!', '#fabd2f', now);
    }
    collectItemAt(x, y, now) {
        const index = this.items.findIndex(item => item.x === x && item.y === y);
        if (index === -1) {
            return;
        }
        const item = this.items[index];
        this.items.splice(index, 1);
        if (item.kind === 'KEY') {
            this.player.hasKey = true;
            this.score += 50 * this.floor;
            this.addFloatingText(x, y, 'КЛЮЧ!', '#fabd2f', now);
        }
        else if (item.kind === 'POTION') {
            const healed = Math.min(this.player.maxHp - this.player.hp, 8);
            this.player.hp += healed;
            this.score += 15;
            this.addFloatingText(x, y, healed > 0 ? `+${healed} HP` : 'MAX HP', '#b8bb26', now);
        }
        else if (item.kind === 'SWORD') {
            this.player.atk += 1;
            this.score += 35;
            this.addFloatingText(x, y, '+1 АТК', '#fe8019', now);
        }
        else if (item.kind === 'SHIELD') {
            this.player.def += 1;
            const healed = Math.min(this.player.maxHp - this.player.hp, 4);
            this.player.hp += healed;
            this.score += 35;
            this.addFloatingText(x, y, healed > 0 ? `+1 ЗАЩ • +${healed} HP` : '+1 ЗАЩ', '#83a598', now);
        }
    }
    advanceFloor(now) {
        this.score += 120 * this.floor;
        this.floor += 1;
        this.player.maxHp += 2;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
        this.buildFloor();
        this.addFloatingText(this.player.x, this.player.y, `ЭТАЖ ${this.floor}`, '#d3869b', now);
    }
    processEnemyTurns(now) {
        let attacksThisTurn = 0;
        const maxAttacksPerTurn = 2;
        for (const enemy of this.enemies) {
            if (this.isDead) {
                break;
            }
            if (this.visibility[enemy.y][enemy.x] !== 'VISIBLE') {
                if (enemy.kind === 'SLIME' && Math.random() < 0.35) {
                    this.moveEnemyRandomly(enemy);
                }
                continue;
            }
            const dist = Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y);
            const manhattan = Math.abs(this.player.x - enemy.x) + Math.abs(this.player.y - enemy.y);
            if (enemy.kind === 'MAGE') {
                if (this.processMageTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, now)) {
                    attacksThisTurn += 1;
                }
                continue;
            }
            if (enemy.kind === 'GHOST') {
                if (this.processGhostTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, now)) {
                    attacksThisTurn += 1;
                }
                continue;
            }
            if (manhattan === 1) {
                if (attacksThisTurn < maxAttacksPerTurn) {
                    enemy.lungeX = (this.player.x - enemy.x) * 0.42;
                    enemy.lungeY = (this.player.y - enemy.y) * 0.42;
                    this.dealDamageToPlayer(enemy.atk, now);
                    attacksThisTurn += 1;
                }
                continue;
            }
            const aggroRange = enemy.kind === 'SLIME' ? 3.5 : enemy.kind === 'BOSS' ? 5.2 : 4.4;
            if (dist <= aggroRange && this.hasLineOfSight(enemy.x, enemy.y, this.player.x, this.player.y)) {
                this.moveEnemyTowardPlayer(enemy, false);
            }
            else if (enemy.kind === 'SLIME' && Math.random() < 0.4) {
                this.moveEnemyRandomly(enemy);
            }
        }
    }
    processMageTurn(enemy, manhattan, dist, canAttack, now) {
        const aligned = enemy.x === this.player.x || enemy.y === this.player.y;
        const hasSight = this.hasLineOfSight(enemy.x, enemy.y, this.player.x, this.player.y);
        const clearShot = aligned && hasSight && this.isProjectilePathClear(enemy.x, enemy.y, this.player.x, this.player.y);
        if (clearShot && manhattan >= 2 && manhattan <= 3) {
            if (!canAttack) {
                return false;
            }
            this.projectiles.push({
                fromX: enemy.x,
                fromY: enemy.y,
                toX: this.player.x,
                toY: this.player.y,
                color: '#d3869b',
                startTime: now,
                durationMs: 220
            });
            this.dealDamageToPlayer(enemy.atk, now);
            return true;
        }
        if (manhattan === 1) {
            const retreatDirs = [
                { x: Math.sign(enemy.x - this.player.x), y: Math.sign(enemy.y - this.player.y) },
                { x: 0, y: 1 },
                { x: 0, y: -1 },
                { x: 1, y: 0 },
                { x: -1, y: 0 }
            ];
            for (const dir of retreatDirs) {
                if (dir.x === 0 && dir.y === 0) {
                    continue;
                }
                const rx = enemy.x + dir.x;
                const ry = enemy.y + dir.y;
                const newDist = Math.abs(rx - this.player.x) + Math.abs(ry - this.player.y);
                if (newDist > 1 && this.canEnemyOccupy(rx, ry, false)) {
                    enemy.x = rx;
                    enemy.y = ry;
                    return false;
                }
            }
            if (!canAttack) {
                return false;
            }
            enemy.lungeX = (this.player.x - enemy.x) * 0.35;
            enemy.lungeY = (this.player.y - enemy.y) * 0.35;
            this.dealDamageToPlayer(Math.max(1, enemy.atk - 1), now);
            return true;
        }
        if (dist <= 4.3 && hasSight) {
            this.moveEnemyTowardPlayer(enemy, false);
        }
        return false;
    }
    processGhostTurn(enemy, manhattan, dist, canAttack, now) {
        const insideWall = this.tiles[enemy.y][enemy.x] === 'WALL';
        if (manhattan === 1 && !insideWall) {
            if (!canAttack) {
                return false;
            }
            enemy.lungeX = (this.player.x - enemy.x) * 0.44;
            enemy.lungeY = (this.player.y - enemy.y) * 0.44;
            this.dealDamageToPlayer(enemy.atk, now);
            return true;
        }
        if (dist <= 4.1) {
            this.moveEnemyTowardPlayer(enemy, true);
        }
        return false;
    }
    isProjectilePathClear(x0, y0, x1, y1) {
        const stepX = Math.sign(x1 - x0);
        const stepY = Math.sign(y1 - y0);
        let cx = x0 + stepX;
        let cy = y0 + stepY;
        while (cx !== x1 || cy !== y1) {
            if (this.enemies.some(other => other.x === cx && other.y === cy)) {
                return false;
            }
            cx += stepX;
            cy += stepY;
        }
        return true;
    }
    dealDamageToPlayer(rawAtk, now) {
        const dmg = Math.max(1, rawAtk - this.player.def);
        this.player.hp = Math.max(0, this.player.hp - dmg);
        this.addFloatingText(this.player.x, this.player.y, `-${dmg}`, '#fb4934', now);
        if (this.player.hp <= 0) {
            this.isDead = true;
        }
    }
    moveEnemyTowardPlayer(enemy, phaseWalls) {
        const dx = this.player.x - enemy.x;
        const dy = this.player.y - enemy.y;
        const candidates = Math.abs(dx) >= Math.abs(dy)
            ? [
                { x: enemy.x + Math.sign(dx), y: enemy.y },
                { x: enemy.x, y: enemy.y + Math.sign(dy) }
            ]
            : [
                { x: enemy.x, y: enemy.y + Math.sign(dy) },
                { x: enemy.x + Math.sign(dx), y: enemy.y }
            ];
        for (const step of candidates) {
            if (step.x === enemy.x && step.y === enemy.y) {
                continue;
            }
            if (this.canEnemyOccupy(step.x, step.y, phaseWalls)) {
                enemy.x = step.x;
                enemy.y = step.y;
                return;
            }
        }
    }
    moveEnemyRandomly(enemy) {
        const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        const nx = enemy.x + dir.x;
        const ny = enemy.y + dir.y;
        if (this.canEnemyOccupy(nx, ny, false)) {
            enemy.x = nx;
            enemy.y = ny;
        }
    }
    canEnemyOccupy(x, y, phaseWalls) {
        if (x <= 0 || x >= this.cols - 1 || y <= 0 || y >= this.rows - 1) {
            return false;
        }
        if (!phaseWalls && !this.isWalkable(x, y)) {
            return false;
        }
        if (this.player.x === x && this.player.y === y) {
            return false;
        }
        if (this.exitPos.x === x && this.exitPos.y === y) {
            return false;
        }
        return !this.enemies.some(other => other.x === x && other.y === y);
    }
    isWalkable(x, y) {
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
            return false;
        }
        return this.tiles[y][x] === 'FLOOR';
    }
    updateVisibility() {
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                if (this.visibility[y][x] === 'VISIBLE') {
                    this.visibility[y][x] = 'EXPLORED';
                }
            }
        }
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                const dist = Math.hypot(x - this.player.x, y - this.player.y);
                if (dist <= this.visionRadius && this.hasLineOfSight(this.player.x, this.player.y, x, y)) {
                    this.visibility[y][x] = 'VISIBLE';
                }
            }
        }
    }
    hasLineOfSight(x0, y0, x1, y1) {
        let cx = x0;
        let cy = y0;
        const dx = Math.abs(x1 - x0);
        const dy = Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx - dy;
        while (cx !== x1 || cy !== y1) {
            if ((cx !== x0 || cy !== y0) && this.tiles[cy][cx] === 'WALL') {
                return false;
            }
            const e2 = 2 * err;
            if (e2 > -dy) {
                err -= dy;
                cx += sx;
            }
            if (e2 < dx) {
                err += dx;
                cy += sy;
            }
        }
        return true;
    }
    addFloatingText(x, y, text, color, now) {
        this.floatingTexts.push({
            x,
            y,
            text,
            color,
            startTime: now,
            durationMs: 780
        });
    }
    getActiveFloatingTexts(now) {
        this.floatingTexts = this.floatingTexts.filter(item => now - item.startTime < item.durationMs);
        return this.floatingTexts;
    }
    getActiveProjectiles(now) {
        this.projectiles = this.projectiles.filter(item => now - item.startTime < item.durationMs);
        return this.projectiles;
    }
    getTiles() {
        return this.tiles;
    }
    getVisibility() {
        return this.visibility;
    }
    getPlayer() {
        return this.player;
    }
    getPlayerLunge() {
        return this.playerLunge;
    }
    getEnemies() {
        return this.enemies;
    }
    getItems() {
        return this.items;
    }
    getExitPos() {
        return this.exitPos;
    }
    getFloor() {
        return this.floor;
    }
    getScore() {
        return this.score;
    }
    getTurnCount() {
        return this.turnCount;
    }
    isGameOver() {
        return this.isDead;
    }
    getPalette() {
        return this.palettes[(this.floor - 1) % this.palettes.length];
    }
}
//# sourceMappingURL=DungeonWorld.js.map