import { EnemyAiController } from '../ai/EnemyAiController.js';
import { VisionCalculator } from '../ai/VisionCalculator.js';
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
        this.vision = new VisionCalculator();
        this.enemyAi = new EnemyAiController(this.vision);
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
        this.visibility = this.vision.createHiddenGrid(this.cols, this.rows);
        this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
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
            this.runEnemyTurns(now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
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
            this.runEnemyTurns(now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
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
                this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
                return true;
            }
            this.addFloatingText(targetX, targetY, 'НУЖЕН КЛЮЧ', '#fabd2f', now);
        }
        this.runEnemyTurns(now);
        this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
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
    runEnemyTurns(now) {
        this.enemyAi.processTurns({
            tiles: this.tiles,
            visibility: this.visibility,
            player: this.player,
            enemies: this.enemies,
            exitPos: this.exitPos,
            isPlayerDead: () => this.isDead,
            onDamagePlayer: (rawAtk, time) => this.dealDamageToPlayer(rawAtk, time),
            onSpawnProjectile: proj => this.projectiles.push(proj)
        }, now);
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
    dealDamageToPlayer(rawAtk, now) {
        const dmg = Math.max(1, rawAtk - this.player.def);
        this.player.hp = Math.max(0, this.player.hp - dmg);
        this.addFloatingText(this.player.x, this.player.y, `-${dmg}`, '#fb4934', now);
        if (this.player.hp <= 0) {
            this.isDead = true;
        }
    }
    isWalkable(x, y) {
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
            return false;
        }
        return this.tiles[y][x] === 'FLOOR';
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