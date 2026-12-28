import { EnemyAiController } from '../ai/EnemyAiController.js';
import { VisionCalculator } from '../ai/VisionCalculator.js';
import { CombatResolver } from '../combat/CombatResolver.js';
import { RoomEventResolver } from '../combat/RoomEventResolver.js';
import { DungeonGenerator } from '../generation/DungeonGenerator.js';
import { getHeroPreset } from './HeroPresets.js';
export class DungeonWorld {
    constructor(audio = null) {
        this.cols = 40;
        this.rows = 24;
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
        this.rubble = [];
        this.gates = [];
        this.traps = [];
        this.audio = null;
        this.selectedHeroClass = 'KNIGHT';
        this.secretRoom = null;
        this.floorTimeLimitMs = null;
        this.floorTimeLeftMs = 0;
        this.deathReason = null;
        this.enemiesKilled = 0;
        this.trapsGenerated = 0;
        this.trapsTriggered = 0;
        this.suppressInitialMusic = false;
        this.baseHeroVisionRadius = 4.6;
        this.altars = [];
        this.runePuzzles = [];
        this.arenaTotems = [];
        this.crystals = [];
        this.eventResolver = new RoomEventResolver();
        this.eventLog = [];
        this.audio = audio;
        this.generator = new DungeonGenerator(this.cols, this.rows);
        this.vision = new VisionCalculator();
        this.enemyAi = new EnemyAiController(this.vision);
        this.combat = new CombatResolver();
        this.player = this.createInitialPlayer();
        this.reset();
    }
    setHeroClass(heroClass) {
        this.selectedHeroClass = heroClass;
    }
    createInitialPlayer() {
        const preset = getHeroPreset(this.selectedHeroClass);
        this.baseHeroVisionRadius = preset.visionRadius;
        return {
            x: 1,
            y: 1,
            prevX: 1,
            prevY: 1,
            hp: preset.hp,
            maxHp: preset.hp,
            atk: preset.atk,
            def: preset.def,
            visionRadius: preset.visionRadius,
            heroClass: preset.id,
            hasKey: false,
            gateKeys: 0,
            facingX: 1
        };
    }
    setAudio(audio) {
        this.audio = audio;
    }
    reset() {
        this.floor = 1;
        this.score = 0;
        this.turnCount = 0;
        this.enemiesKilled = 0;
        this.trapsGenerated = 0;
        this.trapsTriggered = 0;
        this.isDead = false;
        this.deathReason = null;
        this.floatingTexts = [];
        this.eventLog = [];
        this.projectiles = [];
        this.secretRoom = null;
        this.player = this.createInitialPlayer();
        this.audio?.resetMusicHistory();
        this.buildFloor();
    }
    recordEventLog(text, color) {
        const clean = text.trim();
        if (!clean || clean === '...') {
            return;
        }
        this.eventLog.push({
            floor: this.floor,
            turn: this.turnCount,
            text: clean,
            color
        });
        if (this.eventLog.length > 200) {
            this.eventLog.shift();
        }
    }
    getEventLog() {
        return [...this.eventLog];
    }
    buildFloor() {
        const generated = this.generator.generate(this.floor);
        this.tiles = generated.tiles;
        this.exitPos = generated.exitPos;
        this.enemies = generated.enemies;
        this.items = generated.items;
        this.crates = generated.crates;
        this.rubble = generated.rubble;
        this.gates = generated.gates;
        this.traps = generated.traps;
        this.trapsGenerated += generated.traps.length;
        this.secretRoom = generated.secretRoom;
        this.player.x = generated.playerStart.x;
        this.player.y = generated.playerStart.y;
        this.player.prevX = generated.playerStart.x;
        this.player.prevY = generated.playerStart.y;
        this.player.hasKey = false;
        this.player.gateKeys = 0;
        this.player.visionRadius = this.baseHeroVisionRadius;
        this.playerLunge = { x: 0, y: 0 };
        this.altars = generated.altars;
        this.runePuzzles = generated.runePuzzles;
        this.arenaTotems = generated.arenaTotems;
        this.crystals = generated.crystals;
        if (this.floor % 3 === 0) {
            const cycle = Math.floor(this.floor / 3) - 1;
            const baseSeconds = Math.max(90, 150 - cycle * 10);
            const isMobile = typeof window !== 'undefined' &&
                (window.innerWidth <= 920 || window.innerHeight <= 540 || navigator.maxTouchPoints > 0);
            const seconds = isMobile ? baseSeconds * 2 : baseSeconds;
            this.floorTimeLimitMs = seconds * 1000;
            this.floorTimeLeftMs = this.floorTimeLimitMs;
        }
        else {
            this.floorTimeLimitMs = null;
            this.floorTimeLeftMs = 0;
        }
        this.visibility = this.vision.createHiddenGrid(this.cols, this.rows);
        this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
        void this.audio?.playFloorMusic(this.floor, 1.0, true);
    }
    updateTimer(dtMs, now) {
        if (this.isDead || this.floorTimeLimitMs === null) {
            return false;
        }
        this.floorTimeLeftMs = Math.max(0, this.floorTimeLeftMs - dtMs);
        if (this.floorTimeLeftMs <= 0) {
            this.isDead = true;
            this.deathReason = 'TIME';
            this.addFloatingText(this.player.x, this.player.y, 'ВРЕМЯ ВЫШЛО!', '#fb4934', now);
            return true;
        }
        return false;
    }
    findFarthestReachableItemSpot(startX, startY) {
        const closedGates = new Set(this.gates.filter(gate => !gate.isOpen).map(gate => `${gate.x},${gate.y}`));
        const rubbleCells = new Set(this.rubble.map(rock => `${rock.x},${rock.y}`));
        const occupied = new Set([
            `${this.player.x},${this.player.y}`,
            `${this.exitPos.x},${this.exitPos.y}`,
            ...this.items.map(item => `${item.x},${item.y}`),
            ...this.crates.map(crate => `${crate.x},${crate.y}`),
            ...this.traps.map(trap => `${trap.x},${trap.y}`),
            ...closedGates,
            ...rubbleCells
        ]);
        const visited = new Set([`${startX},${startY}`]);
        const queue = [{ x: startX, y: startY, dist: 0 }];
        const candidates = [];
        const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];
        while (queue.length > 0) {
            const current = queue.shift();
            const key = `${current.x},${current.y}`;
            if (current.dist > 0 && !occupied.has(key)) {
                candidates.push({ x: current.x, y: current.y, dist: current.dist });
            }
            for (const dir of dirs) {
                const nx = current.x + dir.x;
                const ny = current.y + dir.y;
                const nKey = `${nx},${ny}`;
                if (nx < 1 || ny < 1 || nx >= this.cols - 1 || ny >= this.rows - 1) {
                    continue;
                }
                if (visited.has(nKey) || this.tiles[ny][nx] !== 'FLOOR') {
                    continue;
                }
                if (closedGates.has(nKey) || rubbleCells.has(nKey)) {
                    continue;
                }
                visited.add(nKey);
                queue.push({ x: nx, y: ny, dist: current.dist + 1 });
            }
        }
        if (candidates.length === 0) {
            return null;
        }
        candidates.sort((a, b) => b.dist - a.dist);
        const poolSize = Math.max(1, Math.ceil(candidates.length * 0.2));
        const chosen = candidates[Math.floor(Math.random() * poolSize)];
        return { x: chosen.x, y: chosen.y };
    }
    isTimedFloor() {
        return this.floorTimeLimitMs !== null;
    }
    getTimeLeftSeconds() {
        return Math.ceil(this.floorTimeLeftMs / 1000);
    }
    getDeathReason() {
        return this.deathReason;
    }
    getTraps() {
        return this.traps;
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
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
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
        const targetCrystal = this.crystals.find(c => !c.broken && c.x === targetX && c.y === targetY);
        if (targetCrystal) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.4, y: delta.y * 0.4 };
            this.eventResolver.hitCrystalByPlayer(targetCrystal, this.createRoomEventContext(), now);
            this.runEnemyTurns(now);
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
            return true;
        }
        const targetEnemy = this.enemies.find(enemy => enemy.x === targetX && enemy.y === targetY);
        if (targetEnemy) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.45, y: delta.y * 0.45 };
            this.combat.attackEnemy(targetEnemy, this.createCombatContext(), now);
            this.runEnemyTurns(now);
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
            return true;
        }
        const targetCrate = this.crates.find(crate => crate.x === targetX && crate.y === targetY);
        if (targetCrate) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.4, y: delta.y * 0.4 };
            this.combat.hitCrate(targetCrate, this.createCombatContext(), now);
            this.runEnemyTurns(now);
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
            return true;
        }
        const targetRubble = this.rubble.find(r => r.x === targetX && r.y === targetY);
        if (targetRubble) {
            this.turnCount += 1;
            this.playerLunge = { x: delta.x * 0.4, y: delta.y * 0.4 };
            this.combat.hitRubble(targetRubble, this.createCombatContext(), now);
            this.runEnemyTurns(now);
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
            return true;
        }
        const targetGate = this.gates.find(g => g.x === targetX && g.y === targetY && !g.isOpen);
        if (targetGate) {
            const opened = this.combat.interactGate(targetGate, this.createCombatContext(), now);
            if (!opened) {
                return false;
            }
            this.turnCount += 1;
            this.runEnemyTurns(now);
            this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
            this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
            return true;
        }
        if (!this.isWalkable(targetX, targetY)) {
            return false;
        }
        this.turnCount += 1;
        this.player.x = targetX;
        this.player.y = targetY;
        this.combat.collectItemAt(targetX, targetY, this.createCombatContext(), now);
        this.triggerTrapAt(targetX, targetY, now);
        this.eventResolver.handlePlayerStep(this.createRoomEventContext(), now);
        if (targetX === this.exitPos.x && targetY === this.exitPos.y) {
            if (this.player.hasKey) {
                this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
                return true;
            }
            this.audio?.playSfx('trying_door', 0.85);
            this.addFloatingText(targetX, targetY, 'НУЖЕН КЛЮЧ', '#fabd2f', now);
        }
        this.runEnemyTurns(now);
        this.eventResolver.updateArenaProgress(this.createRoomEventContext(), now);
        this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.player.visionRadius);
        return true;
    }
    createRoomEventContext() {
        return {
            tiles: this.tiles,
            visibility: this.visibility,
            player: this.player,
            enemies: this.enemies,
            items: this.items,
            gates: this.gates,
            altars: this.altars,
            runePuzzles: this.runePuzzles,
            arenaTotems: this.arenaTotems,
            crystals: this.crystals,
            exitPos: this.exitPos,
            floor: this.floor,
            addScore: pts => {
                this.score += pts;
            },
            addTimeSeconds: seconds => {
                if (this.floorTimeLimitMs !== null) {
                    this.floorTimeLeftMs += seconds * 1000;
                }
            },
            onFloatingText: (x, y, text, color, time) => this.addFloatingText(x, y, text, color, time),
            onAltarSound: () => this.audio?.playSfx('heal', 0.9),
            onRuneSound: success => this.audio?.playSfx(success ? 'key_inner_door' : 'damage', 0.85),
            onArenaLockSound: () => this.audio?.playSfx('open_inner_door', 0.95),
            onCrystalBreakSound: () => this.audio?.playSfx('break_crate', 0.9)
        };
    }
    getAltars() {
        return this.altars;
    }
    getRunePuzzles() {
        return this.runePuzzles;
    }
    getArenaTotems() {
        return this.arenaTotems;
    }
    getCrystals() {
        return this.crystals;
    }
    completeFloorDescent(now) {
        this.score += 120 * this.floor;
        this.floor += 1;
        const baseHeal = Math.max(0, 4 - Math.floor((this.floor - 1) / 2));
        const knightBonusHeal = this.player.heroClass === 'KNIGHT' ? 2 : 0;
        const healAmount = baseHeal + knightBonusHeal;
        const perkLogs = [];
        if (this.player.heroClass === 'KNIGHT' && (this.floor - 1) % 3 === 0) {
            this.player.def += 1;
            perkLogs.push('+1 ЗАЩ');
        }
        else if (this.player.heroClass === 'RANGER' && (this.floor - 1) % 2 === 0) {
            this.baseHeroVisionRadius = Math.min(7.5, Number((this.baseHeroVisionRadius + 0.3).toFixed(1)));
            this.player.visionRadius = this.baseHeroVisionRadius;
            perkLogs.push('🔦' + this.player.visionRadius);
        }
        else if (this.player.heroClass === 'DWARF' && (this.floor - 1) % 2 === 0) {
            this.player.maxHp += 3;
            this.player.hp += 3;
            perkLogs.push('+3 MAX HP');
        }
        else if (this.player.heroClass === 'MAGE' && (this.floor - 1) % 3 === 0) {
            this.player.atk += 1;
            perkLogs.push('+1 АТК');
        }
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
        this.buildFloor();
        const bonusSuffix = perkLogs.length > 0 ? ' • ' + perkLogs.join(', ') : '';
        if (this.floorTimeLimitMs !== null) {
            const sec = Math.round(this.floorTimeLimitMs / 1000);
            const alarmText = '⏱ ЭТАЖ ' + this.floor + ' НА ВРЕМЯ • ' + sec + 'С!' + bonusSuffix;
            this.audio?.playTimedFloorAlarm();
            this.recordEventLog(alarmText, '#fb4934');
            this.floatingTexts.push({
                x: this.player.x,
                y: this.player.y,
                text: alarmText,
                color: '#fb4934',
                startTime: now,
                durationMs: 1800
            });
            return;
        }
        const healTag = healAmount > 0 ? ' (+' + healAmount + ' HP)' : '';
        this.addFloatingText(this.player.x, this.player.y, 'ЭТАЖ ' + this.floor + healTag + bonusSuffix, '#d3869b', now);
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
            rubble: this.rubble,
            gates: this.gates,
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
            setRubble: next => {
                this.rubble = next;
            },
            setGates: next => {
                this.gates = next;
            },
            onFloatingText: (x, y, text, color, time) => this.addFloatingText(x, y, text, color, time),
            onPlayerDied: () => {
                this.isDead = true;
                this.deathReason = 'HP';
            },
            onPlayerDamaged: () => this.audio?.playSfx('damage', 0.9),
            onEnemyHit: kind => this.audio?.playEnemyHit(kind),
            onEnemyKilled: () => {
                this.enemiesKilled += 1;
            },
            onCrateHit: () => this.audio?.playSfx('hit_crate'),
            onCrateBroken: () => this.audio?.playSfx('break_crate'),
            onRubbleHit: () => this.audio?.playSfx('rockfall', 0.9),
            onKeyCollected: () => this.audio?.playSfx('key_floor', 0.9),
            onGateKeyCollected: () => this.audio?.playSfx('key_inner_door', 0.9),
            onKeyTheft: (x, y) => {
                if (this.visibility[y]?.[x] === 'VISIBLE') {
                    this.audio?.playSfx('key_theft', 0.9);
                }
            },
            onGateOpened: () => this.audio?.playSfx('open_inner_door', 0.9),
            onGateKicked: () => this.audio?.playSfx('kick_grate', 0.9),
            onLockedDoorTried: () => this.audio?.playSfx('trying_door', 0.85),
            onHealCollected: () => this.audio?.playSfx('heal', 0.85),
            onPoisonCollected: () => this.audio?.playSfx('poison', 0.9),
            onSwordCollected: () => this.audio?.playSfx('sword', 0.9),
            onCursedSwordCollected: () => this.audio?.playSfx('cursed_sword', 0.9),
            onShieldCollected: () => this.audio?.playSfx('shield', 0.9),
            onRustyShieldCollected: () => this.audio?.playSfx('rusty_shield', 0.9),
            onRelocateKey: kind => this.spawnRelocatedKey(kind),
            onFloorBossDefeated: time => this.revealSecretRoom(time)
        };
    }
    triggerTrapAt(x, y, now) {
        const trap = this.traps.find(t => t.x === x && t.y === y && !t.triggered);
        if (!trap) {
            return;
        }
        trap.triggered = true;
        this.trapsTriggered += 1;
        this.audio?.playSfx('trying_door', 0.95);
        const openedGate = this.gates.find(g => g.isOpen && !(g.x === this.player.x && g.y === this.player.y));
        if (openedGate) {
            openedGate.isOpen = false;
            this.spawnRelocatedKey('GATE_KEY');
            this.addFloatingText(x, y, 'ЛОВУШКА: РЕШЁТКА ЗАПЕРТА!', '#fb4934', now);
            return;
        }
        const closedGate = this.gates.find(g => !g.isOpen);
        if (closedGate) {
            this.spawnRelocatedKey('GATE_KEY');
            this.gates.push({
                id: Date.now() % 100000,
                x: closedGate.x,
                y: closedGate.y,
                isOpen: false
            });
            this.addFloatingText(x, y, 'ЛОВУШКА: ДВОЙНОЙ ЗАМОК!', '#fb4934', now);
            return;
        }
        this.addFloatingText(x, y, 'ЩЕЛЧОК МЕХАНИЗМА!', '#fabd2f', now);
    }
    getRunSummary() {
        const activeFloorTraps = this.traps.length;
        const passedBeforeCurrent = Math.max(0, this.trapsGenerated - activeFloorTraps);
        return {
            heroClass: this.player.heroClass,
            deathReason: this.deathReason,
            floorsCleared: Math.max(0, this.floor - 1),
            currentFloor: this.floor,
            enemiesKilled: this.enemiesKilled,
            trapsPassed: passedBeforeCurrent + this.trapsTriggered,
            trapsTriggered: this.trapsTriggered,
            score: this.score
        };
    }
    spawnRelocatedKey(kind) {
        const spot = this.findFarthestReachableItemSpot(this.player.x, this.player.y);
        if (!spot) {
            return;
        }
        this.items.push({
            id: Math.floor(Math.random() * 100000) + 20000,
            kind,
            x: spot.x,
            y: spot.y
        });
    }
    revealSecretRoom(now) {
        if (!this.secretRoom || this.secretRoom.isOpen) {
            return;
        }
        this.secretRoom.isOpen = true;
        const door = this.secretRoom.doorPos;
        this.tiles[door.y][door.x] = 'FLOOR';
        this.visibility[door.y][door.x] = 'EXPLORED';
        for (const cell of this.secretRoom.cells) {
            this.visibility[cell.y][cell.x] = 'EXPLORED';
        }
        this.audio?.playSfx('open_secret_room', 0.9);
        this.recordEventLog('ТАЙНАЯ КОМНАТА ОТКРЫТА!', '#d3869b');
        this.floatingTexts.push({
            x: this.player.x,
            y: this.player.y,
            text: 'ТАЙНАЯ КОМНАТА ОТКРЫТА!',
            color: '#d3869b',
            startTime: now,
            durationMs: 1200
        });
    }
    runEnemyTurns(now) {
        const combatCtx = this.createCombatContext();
        this.enemyAi.processTurns({
            tiles: this.tiles,
            visibility: this.visibility,
            player: this.player,
            enemies: this.enemies,
            items: this.items,
            crates: this.crates,
            rubble: this.rubble,
            gates: this.gates,
            crystals: this.crystals,
            exitPos: this.exitPos,
            isPlayerDead: () => this.isDead,
            onDamagePlayer: (rawAtk, time) => this.combat.dealDamageToPlayer(rawAtk, combatCtx, time),
            onSpawnProjectile: proj => {
                this.audio?.playSfx('mage_shot', 0.85);
                this.projectiles.push(proj);
            },
            onEnemyCollectItem: (enemy, item, time) => this.combat.applyArtifactToEnemy(enemy, item, combatCtx, time),
            onEnemyHitCrate: (enemy, crate, time) => this.combat.enemyHitCrate(enemy, crate, combatCtx, time),
            onEnemyHitRubble: (enemy, rubble, time) => this.combat.enemyHitRubble(enemy, rubble, combatCtx, time),
            onEnemyInteractGate: (enemy, gate, time) => this.combat.enemyInteractGate(enemy, gate, combatCtx, time),
            onEnemyHitCrystal: (enemy, crystal, time) => {
                void enemy;
                this.eventResolver.hitCrystalByEnemy(crystal, this.createRoomEventContext(), time);
            }
        }, now);
    }
    getCrates() {
        return this.crates;
    }
    getRubble() {
        return this.rubble;
    }
    getGates() {
        return this.gates;
    }
    isWalkable(x, y) {
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
            return false;
        }
        return this.tiles[y][x] === 'FLOOR';
    }
    addFloatingText(x, y, text, color, now) {
        if (this.visibility[y]?.[x] !== 'VISIBLE') {
            return;
        }
        this.recordEventLog(text, color);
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