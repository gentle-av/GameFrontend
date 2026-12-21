import { EnemyAiController } from '../ai/EnemyAiController.js';
import { VisionCalculator } from '../ai/VisionCalculator.js';
import { DungeonGenerator } from './DungeonGenerator.js';
import {
  DungeonAction,
  DungeonItem,
  EnemyEntity,
  FloatingText,
  FloorPalette,
  PlayerState,
  Point,
  ProjectileEffect,
  TileType,
  VisibilityState
} from './Types.js';

export class DungeonWorld {
  public readonly cols: number = 28;
  public readonly rows: number = 18;
  private readonly visionRadius: number = 4.6;
  private generator: DungeonGenerator;
  private vision: VisionCalculator;
  private enemyAi: EnemyAiController;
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
  private nextDropId: number = 10000;

  constructor() {
    this.generator = new DungeonGenerator(this.cols, this.rows);
    this.vision = new VisionCalculator();
    this.enemyAi = new EnemyAiController(this.vision);
    this.player = this.createInitialPlayer();
    this.reset();
  }

  private createInitialPlayer(): PlayerState {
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

  public reset(): void {
    this.floor = 1;
    this.score = 0;
    this.turnCount = 0;
    this.isDead = false;
    this.floatingTexts = [];
    this.projectiles = [];
    this.player = this.createInitialPlayer();
    this.buildFloor();
  }

  private buildFloor(): void {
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

  public completeFloorDescent(now: number): void {
    this.advanceFloor(now);
  }

  public isReadyToDescend(): boolean {
    return (
      !this.isDead &&
      this.player.hasKey &&
      this.player.x === this.exitPos.x &&
      this.player.y === this.exitPos.y
    );
  }

  private runEnemyTurns(now: number): void {
    this.enemyAi.processTurns(
      {
        tiles: this.tiles,
        visibility: this.visibility,
        player: this.player,
        enemies: this.enemies,
        exitPos: this.exitPos,
        isPlayerDead: () => this.isDead,
        onDamagePlayer: (rawAtk, time) => this.dealDamageToPlayer(rawAtk, time),
        onSpawnProjectile: proj => this.projectiles.push(proj)
      },
      now
    );
  }

  private attackEnemy(enemy: EnemyEntity, now: number): void {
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

  private dropBossLoot(x: number, y: number, now: number): void {
    this.items = this.items.filter(item => !(item.x === x && item.y === y));
    this.items.push({ id: this.nextDropId++, kind: 'KEY', x, y });
    this.addFloatingText(x, y, 'КЛЮЧ ВЫПАЛ!', '#fabd2f', now);
  }

  private collectItemAt(x: number, y: number, now: number): void {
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
    } else if (item.kind === 'POTION') {
      const healed = Math.min(this.player.maxHp - this.player.hp, 8);
      this.player.hp += healed;
      this.score += 15;
      this.addFloatingText(x, y, healed > 0 ? `+${healed} HP` : 'MAX HP', '#b8bb26', now);
    } else if (item.kind === 'SWORD') {
      this.player.atk += 1;
      this.score += 35;
      this.addFloatingText(x, y, '+1 АТК', '#fe8019', now);
    } else if (item.kind === 'SHIELD') {
      this.player.def += 1;
      const healed = Math.min(this.player.maxHp - this.player.hp, 4);
      this.player.hp += healed;
      this.score += 35;
      this.addFloatingText(
        x,
        y,
        healed > 0 ? `+1 ЗАЩ • +${healed} HP` : '+1 ЗАЩ',
        '#83a598',
        now
      );
    }
  }

  private advanceFloor(now: number): void {
    this.score += 120 * this.floor;
    this.floor += 1;
    this.player.maxHp += 2;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
    this.buildFloor();
    this.addFloatingText(this.player.x, this.player.y, `ЭТАЖ ${this.floor}`, '#d3869b', now);
  }

  private dealDamageToPlayer(rawAtk: number, now: number): void {
    const dmg = Math.max(1, rawAtk - this.player.def);
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.addFloatingText(this.player.x, this.player.y, `-${dmg}`, '#fb4934', now);
    if (this.player.hp <= 0) {
      this.isDead = true;
    }
  }

  private isWalkable(x: number, y: number): boolean {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
      return false;
    }
    return this.tiles[y][x] === 'FLOOR';
  }

  private addFloatingText(x: number, y: number, text: string, color: string, now: number): void {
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
