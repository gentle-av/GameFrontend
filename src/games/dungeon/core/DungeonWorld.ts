import { EnemyAiController } from '../ai/EnemyAiController.js';
import { VisionCalculator } from '../ai/VisionCalculator.js';
import { DungeonAudio } from '../audio/DungeonAudio.js';
import { CombatContext, CombatResolver } from '../combat/CombatResolver.js';
import { DungeonGenerator } from '../generation/DungeonGenerator.js';
import { getHeroPreset } from './HeroPresets.js';
import {
  DungeonAction,
  DungeonCrate,
  DungeonGate,
  DungeonItem,
  DungeonRubble,
  EnemyEntity,
  FloatingText,
  FloorPalette,
  HeroClassId,
  PlayerState,
  Point,
  ProjectileEffect,
  SecretRoomInfo,
  TileType,
  VisibilityState
} from './Types.js';

export class DungeonWorld {
  public readonly cols: number = 40;
  public readonly rows: number = 24;
  private readonly visionRadius: number = 4.6;
  private generator: DungeonGenerator;
  private vision: VisionCalculator;
  private enemyAi: EnemyAiController;
  private combat: CombatResolver;
  private tiles: TileType[][] = [];
  private visibility: VisibilityState[][] = [];
  private player: PlayerState;
  private enemies: EnemyEntity[] = [];
  private items: DungeonItem[] = [];
  private exitPos: Point = { x: 0, y: 0 };
  private floor: number = 1;
  private score: number = 0;
  private turnCount: number = 0;
  private isDead: boolean = false;
  private playerLunge: Point = { x: 0, y: 0 };
  private floatingTexts: FloatingText[] = [];
  private palettes: FloorPalette[] = [
    { tint: '#fe8019', torch: '#fabd2f', accent: '#fbf1c7' },
    { tint: '#b8bb26', torch: '#8ec07c', accent: '#fabd2f' },
    { tint: '#83a598', torch: '#8ec07c', accent: '#d3869b' },
    { tint: '#d3869b', torch: '#fb4934', accent: '#fabd2f' },
    { tint: '#fabd2f', torch: '#fe8019', accent: '#fbf1c7' }
  ];
  private projectiles: ProjectileEffect[] = [];
  private crates: DungeonCrate[] = [];
  private rubble: DungeonRubble[] = [];
  private gates: DungeonGate[] = [];
  private audio: DungeonAudio | null = null;
  private selectedHeroClass: HeroClassId = 'KNIGHT';
  private secretRoom: SecretRoomInfo | null = null;

  constructor(audio: DungeonAudio | null = null) {
    this.audio = audio;
    this.generator = new DungeonGenerator(this.cols, this.rows);
    this.vision = new VisionCalculator();
    this.enemyAi = new EnemyAiController(this.vision);
    this.combat = new CombatResolver();
    this.player = this.createInitialPlayer();
    this.reset();
  }

  public setHeroClass(heroClass: HeroClassId): void {
    this.selectedHeroClass = heroClass;
  }

  private createInitialPlayer(): PlayerState {
    const preset = getHeroPreset(this.selectedHeroClass);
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

  public setAudio(audio: DungeonAudio | null): void {
    this.audio = audio;
  }

  public reset(): void {
    this.floor = 1;
    this.score = 0;
    this.turnCount = 0;
    this.isDead = false;
    this.floatingTexts = [];
    this.projectiles = [];
    this.secretRoom = null;
    this.player = this.createInitialPlayer();
    this.audio?.resetMusicHistory();
    this.buildFloor();
  }

  private buildFloor(): void {
    const generated = this.generator.generate(this.floor);
    this.tiles = generated.tiles;
    this.exitPos = generated.exitPos;
    this.enemies = generated.enemies;
    this.items = generated.items;
    this.crates = generated.crates;
    this.rubble = generated.rubble;
    this.gates = generated.gates;
    this.secretRoom = generated.secretRoom;
    this.player.x = generated.playerStart.x;
    this.player.y = generated.playerStart.y;
    this.player.prevX = generated.playerStart.x;
    this.player.prevY = generated.playerStart.y;
    this.player.hasKey = false;
    this.player.gateKeys = 0;
    this.playerLunge = { x: 0, y: 0 };
    this.visibility = this.vision.createHiddenGrid(this.cols, this.rows);
    this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
    void this.audio?.playFloorMusic(this.floor);
  }

  public performAction(action: DungeonAction, now: number): boolean {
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
    const deltaMap: Record<Exclude<DungeonAction, 'WAIT'>, Point> = {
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
    const targetRubble = this.rubble.find(r => r.x === targetX && r.y === targetY);
    if (targetRubble) {
      this.turnCount += 1;
      this.playerLunge = { x: delta.x * 0.4, y: delta.y * 0.4 };
      this.combat.hitRubble(targetRubble, this.createCombatContext(), now);
      this.runEnemyTurns(now);
      this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
      return true;
    }
    const targetGate = this.gates.find(g => g.x === targetX && g.y === targetY);
    if (targetGate) {
      const opened = this.combat.interactGate(targetGate, this.createCombatContext(), now);
      if (!opened) {
        return false;
      }
      this.turnCount += 1;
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
      this.audio?.playSfx('trying_door', 0.85);
      this.addFloatingText(targetX, targetY, 'НУЖЕН КЛЮЧ', '#fabd2f', now);
    }
    this.runEnemyTurns(now);
    this.vision.updateVisibility(this.visibility, this.tiles, this.player, this.visionRadius);
    return true;
  }

  public completeFloorDescent(now: number): void {
    this.score += 120 * this.floor;
    this.floor += 1;
    const healAmount = Math.max(0, 4 - Math.floor((this.floor - 1) / 2));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
    this.buildFloor();
    const label = healAmount > 0 ? `ЭТАЖ ${this.floor} (+${healAmount} HP)` : `ЭТАЖ ${this.floor}`;
    this.addFloatingText(this.player.x, this.player.y, label, '#d3869b', now);
  }

  public isReadyToDescend(): boolean {
    return (
      !this.isDead &&
      this.player.hasKey &&
      this.player.x === this.exitPos.x &&
      this.player.y === this.exitPos.y
    );
  }

  private createCombatContext(): CombatContext {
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
      onFloatingText: (x, y, text, color, time) =>
        this.addFloatingText(x, y, text, color, time),
      onPlayerDied: () => {
        this.isDead = true;
      },
      onPlayerDamaged: () => this.audio?.playSfx('damage', 0.9),
      onEnemyHit: kind => this.audio?.playEnemyHit(kind),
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
      onFloorBossDefeated: time => this.revealSecretRoom(time)
    };
  }

  private revealSecretRoom(now: number): void {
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
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y,
      text: 'ТАЙНАЯ КОМНАТА ОТКРЫТА!',
      color: '#d3869b',
      startTime: now,
      durationMs: 1200
    });
  }

  private runEnemyTurns(now: number): void {
    const combatCtx = this.createCombatContext();
    this.enemyAi.processTurns(
      {
        tiles: this.tiles,
        visibility: this.visibility,
        player: this.player,
        enemies: this.enemies,
        items: this.items,
        crates: this.crates,
        rubble: this.rubble,
        gates: this.gates,
        exitPos: this.exitPos,
        isPlayerDead: () => this.isDead,
        onDamagePlayer: (rawAtk, time) =>
          this.combat.dealDamageToPlayer(rawAtk, combatCtx, time),
        onSpawnProjectile: proj => {
          this.audio?.playSfx('mage_shot', 0.85);
          this.projectiles.push(proj);
        },
        onEnemyCollectItem: (enemy, item, time) =>
          this.combat.applyArtifactToEnemy(enemy, item, combatCtx, time),
        onEnemyHitCrate: (enemy, crate, time) =>
          this.combat.enemyHitCrate(enemy, crate, combatCtx, time),
        onEnemyHitRubble: (enemy, rubble, time) =>
          this.combat.enemyHitRubble(enemy, rubble, combatCtx, time),
        onEnemyInteractGate: (enemy, gate, time) =>
          this.combat.enemyInteractGate(enemy, gate, combatCtx, time)
      },
      now
    );
  }

  public getCrates(): DungeonCrate[] {
    return this.crates;
  }

  public getRubble(): DungeonRubble[] {
    return this.rubble;
  }

  public getGates(): DungeonGate[] {
    return this.gates;
  }

  private isWalkable(x: number, y: number): boolean {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
      return false;
    }
    return this.tiles[y][x] === 'FLOOR';
  }

  private addFloatingText(x: number, y: number, text: string, color: string, now: number): void {
    if (this.visibility[y]?.[x] !== 'VISIBLE') {
      return;
    }
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      startTime: now,
      durationMs: 780
    });
  }

  public getActiveFloatingTexts(now: number): FloatingText[] {
    this.floatingTexts = this.floatingTexts.filter(item => now - item.startTime < item.durationMs);
    return this.floatingTexts;
  }

  public getActiveProjectiles(now: number): ProjectileEffect[] {
    this.projectiles = this.projectiles.filter(item => now - item.startTime < item.durationMs);
    return this.projectiles;
  }

  public getTiles(): TileType[][] {
    return this.tiles;
  }

  public getVisibility(): VisibilityState[][] {
    return this.visibility;
  }

  public getPlayer(): PlayerState {
    return this.player;
  }

  public getPlayerLunge(): Point {
    return this.playerLunge;
  }

  public getEnemies(): EnemyEntity[] {
    return this.enemies;
  }

  public getItems(): DungeonItem[] {
    return this.items;
  }

  public getExitPos(): Point {
    return this.exitPos;
  }

  public getFloor(): number {
    return this.floor;
  }

  public getScore(): number {
    return this.score;
  }

  public getTurnCount(): number {
    return this.turnCount;
  }

  public isGameOver(): boolean {
    return this.isDead;
  }

  public getPalette(): FloorPalette {
    return this.palettes[(this.floor - 1) % this.palettes.length];
  }
}
