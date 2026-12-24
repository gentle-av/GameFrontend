import { EnemyAiController } from '../ai/EnemyAiController.js';
import { VisionCalculator } from '../ai/VisionCalculator.js';
import { CombatResolver } from '../combat/CombatResolver.js';
import { DungeonGenerator } from '../generation/DungeonGenerator.js';
export class DungeonWorld {
    constructor(audio = null) {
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
        this.crates = [];
        this.audio = null;
        this.audio = audio;
        this.generator = new DungeonGenerator(this.cols, this.rows);
        this.vision = new VisionCalculator();
        this.enemyAi = new EnemyAiController(this.vision);
        this.combat = new CombatResolver();
        this.player = this.createInitialPlayer();
        this.reset();
    }
    setAudio(audio) {
        this.audio = audio;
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
        this.audio?.resetMusicHistory();
        this.buildFloor();
    }
    buildFloor() {
        const generated = this.generator.generate(this.floor);
        this.tiles = generated.tiles;
        this.exitPos = generated.exitPos;
        this.enemies = generated.enemies;
        this.items = generated.items;
        this.crates = generated.crates;
        this.player.x = generated.playerStart.x;
        this.player.y = generated.playerStart.y;
        this.player.prevX = generated.playerStart.x;
        this.player.prevY = generated.playerStart.y;
        this.player.hasKey = false;
        this.playerLunge = { x: 0, y: 0 };
        this.visibility = this.vision.createHiddenGrid(this.cols, this.rows);
        this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
        void this.audio?.playFloorMusic(this.floor);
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
            this.combat.attackEnemy(targetEnemy, this.createCombatContext(), now);
            this.runEnemyTurns(now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
            return true;
        }
        const targetCrate = this.crates.find(crate => crate.x === targetX && crate.y === targetY);
        if (targetCrate) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.4, y: delta.y * 0.4 };
            this.combat.hitCrate(targetCrate, this.createCombatContext(), now);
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
        this.combat.collectItemAt(targetX, targetY, this.createCombatContext(), now);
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
        this.score += 120 * this.floor;
        this.floor += 1;
        this.player.maxHp += 2;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
        this.buildFloor();
        this.addFloatingText(this.player.x, this.player.y, `ЭТАЖ ${this.floor}`, '#d3869b', now);
    }
    isReadyToDescend() {
        return (!this.isDead &&
            this.player.hasKey &&
            this.player.x === this.exitPos.x &&
            this.player.y === this.exitPos.y);
    }
    createCombatContext() {
        return {
            player: this.player,
            enemies: this.enemies,
            items: this.items,
            crates: this.crates,
            floor: this.floor,
            addScore: pts => {
                this.score += pts;
            },
            setEnemies: next => {
                this.enemies = next;
            },
            setItems: next => {
                this.items = next;
            },
            setCrates: next => {
                this.crates = next;
            },
            onFloatingText: (x, y, text, color, time) => this.addFloatingText(x, y, text, color, time),
            onPlayerDied: () => {
                this.isDead = true;
            },
            onPlayerDamaged: () => this.audio?.playSfx('damage', 0.9),
            onEnemyHit: kind => this.audio?.playEnemyHit(kind),
            onCrateHit: () => this.audio?.playSfx('hit_crate'),
            onCrateBroken: () => this.audio?.playSfx('break_crate'),
            onKeyCollected: () => this.audio?.playSfx('next_floor', 0.35, 950),
            onHealCollected: () => this.audio?.playSfx('heal', 0.85),
            onSwordCollected: () => this.audio?.playSfx('sword', 0.9),
            onShieldCollected: () => this.audio?.playSfx('shield', 0.9)
        };
    }
    runEnemyTurns(now) {
        const combatCtx = this.createCombatContext();
        this.enemyAi.processTurns({
            tiles: this.tiles,
            visibility: this.visibility,
            player: this.player,
            enemies: this.enemies,
            crates: this.crates,
            exitPos: this.exitPos,
            isPlayerDead: () => this.isDead,
            onDamagePlayer: (rawAtk, time) => this.combat.dealDamageToPlayer(rawAtk, combatCtx, time),
            onSpawnProjectile: proj => this.projectiles.push(proj)
        }, now);
    }
    getCrates() {
        return this.crates;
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