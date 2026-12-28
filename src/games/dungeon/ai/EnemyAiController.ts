import {
  DungeonCrate,
  DungeonCrystal,
  DungeonGate,
  DungeonItem,
  DungeonRubble,
  EnemyEntity,
  PlayerState,
  Point,
  ProjectileEffect,
  TileType,
  VisibilityState
} from '../core/Types.js';
import { VisionCalculator } from './VisionCalculator.js';

export interface EnemyTurnContext {
  tiles: TileType[][];
  visibility: VisibilityState[][];
  player: PlayerState;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  crates: DungeonCrate[];
  rubble: DungeonRubble[];
  gates: DungeonGate[];
  crystals: DungeonCrystal[];
  exitPos: Point;
  isPlayerDead: () => boolean;
  onDamagePlayer: (rawAtk: number, now: number) => void;
  onSpawnProjectile: (proj: ProjectileEffect) => void;
  onEnemyCollectItem: (enemy: EnemyEntity, item: DungeonItem, now: number) => void;
  onEnemyHitCrate: (enemy: EnemyEntity, crate: DungeonCrate, now: number) => void;
  onEnemyHitRubble: (enemy: EnemyEntity, rubble: DungeonRubble, now: number) => void;
  onEnemyInteractGate: (enemy: EnemyEntity, gate: DungeonGate, now: number) => boolean;
  onEnemyHitCrystal: (enemy: EnemyEntity, crystal: DungeonCrystal, now: number) => void;
}

export class EnemyAiController {
  private vision: VisionCalculator;

  constructor(vision: VisionCalculator) {
    this.vision = vision;
  }

  public processTurns(ctx: EnemyTurnContext, now: number): void {
    let attacksThisTurn = 0;
    const maxAttacksPerTurn = 2;
    for (const enemy of ctx.enemies) {
      if (ctx.isPlayerDead()) {
        break;
      }
      const activeCrystal = ctx.crystals.find(
        c =>
          !c.broken &&
          c.alerted &&
          Math.hypot(c.x - enemy.x, c.y - enemy.y) <= 7.5 &&
          this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, c.x, c.y)
      );
      if (activeCrystal) {
        if (Math.abs(activeCrystal.x - enemy.x) + Math.abs(activeCrystal.y - enemy.y) === 1) {
          enemy.lungeX = (activeCrystal.x - enemy.x) * 0.4;
          enemy.lungeY = (activeCrystal.y - enemy.y) * 0.4;
          ctx.onEnemyHitCrystal(enemy, activeCrystal, now);
          continue;
        }
        if (this.moveTowardTarget(enemy, { x: activeCrystal.x, y: activeCrystal.y }, false, ctx, now)) {
          continue;
        }
      }
      const isVisible = ctx.visibility[enemy.y][enemy.x] === 'VISIBLE';
      if (!isVisible) {
        if (enemy.kind === 'SLIME' && Math.random() < 0.35) {
          this.moveRandomly(enemy, ctx);
        }
        continue;
      }
      if (enemy.kind !== 'SLIME' && this.trySeekAndUseArtifacts(enemy, ctx, now)) {
        continue;
      }
      const dist = Math.hypot(ctx.player.x - enemy.x, ctx.player.y - enemy.y);
      const manhattan = Math.abs(ctx.player.x - enemy.x) + Math.abs(ctx.player.y - enemy.y);
      if (enemy.kind === 'MAGE') {
        if (this.processMageTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, ctx, now)) {
          attacksThisTurn += 1;
        }
        continue;
      }
      if (enemy.kind === 'GHOST') {
        if (this.processGhostTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, ctx, now)) {
          attacksThisTurn += 1;
        }
        continue;
      }
      if (manhattan === 1) {
        if (attacksThisTurn < maxAttacksPerTurn) {
          enemy.lungeX = (ctx.player.x - enemy.x) * 0.42;
          enemy.lungeY = (ctx.player.y - enemy.y) * 0.42;
          ctx.onDamagePlayer(enemy.atk, now);
          attacksThisTurn += 1;
        }
        continue;
      }
      const aggroRange = enemy.kind === 'SLIME' ? 3.5 : enemy.kind === 'BOSS' ? 6.0 : 5.0;
      if (
        dist <= aggroRange &&
        this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, ctx.player.x, ctx.player.y)
      ) {
        this.moveTowardTarget(enemy, { x: ctx.player.x, y: ctx.player.y }, false, ctx, now);
      } else if (enemy.kind === 'SLIME' && Math.random() < 0.4) {
        this.moveRandomly(enemy, ctx);
      }
    }
  }

  private trySeekAndUseArtifacts(
    enemy: EnemyEntity,
    ctx: EnemyTurnContext,
    now: number
  ): boolean {
    const cursedKinds = new Set(['POISON', 'CURSED_SWORD', 'CURSED_SHIELD']);
    const loot = ctx.items.filter(item => !cursedKinds.has(item.kind));
    let bestTarget: Point | null = null;
    let bestDist = 5.2;
    for (const item of loot) {
      if (item.kind === 'POTION' && enemy.hp >= enemy.maxHp) {
        continue;
      }
      const d = Math.hypot(item.x - enemy.x, item.y - enemy.y);
      if (
        d < bestDist &&
        this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, item.x, item.y)
      ) {
        bestDist = d;
        bestTarget = { x: item.x, y: item.y };
      }
    }
    if (!bestTarget) {
      for (const crate of ctx.crates) {
        const d = Math.hypot(crate.x - enemy.x, crate.y - enemy.y);
        if (
          d < bestDist &&
          this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, crate.x, crate.y)
        ) {
          bestDist = d;
          bestTarget = { x: crate.x, y: crate.y };
        }
      }
    }
    if (!bestTarget) {
      return false;
    }
    return this.moveTowardTarget(enemy, bestTarget, enemy.kind === 'GHOST', ctx, now);
  }

  private processMageTurn(
    enemy: EnemyEntity,
    manhattan: number,
    dist: number,
    canAttack: boolean,
    ctx: EnemyTurnContext,
    now: number
  ): boolean {
    const aligned = enemy.x === ctx.player.x || enemy.y === ctx.player.y;
    const hasSight = this.vision.hasLineOfSight(
      ctx.tiles,
      enemy.x,
      enemy.y,
      ctx.player.x,
      ctx.player.y
    );
    const clearShot =
      aligned &&
      hasSight &&
      this.isProjectilePathClear(enemy.x, enemy.y, ctx.player.x, ctx.player.y, ctx);
    if (clearShot && manhattan >= 2 && manhattan <= 3) {
      if (!canAttack) {
        return false;
      }
      ctx.onSpawnProjectile({
        fromX: enemy.x,
        fromY: enemy.y,
        toX: ctx.player.x,
        toY: ctx.player.y,
        color: '#d3869b',
        startTime: now,
        durationMs: 220
      });
      ctx.onDamagePlayer(enemy.atk, now);
      return true;
    }
    if (manhattan === 1) {
      const retreatDirs: Point[] = [
        { x: Math.sign(enemy.x - ctx.player.x), y: Math.sign(enemy.y - ctx.player.y) },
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
        const newDist = Math.abs(rx - ctx.player.x) + Math.abs(ry - ctx.player.y);
        if (newDist > 1 && this.canOccupy(rx, ry, false, ctx)) {
          this.stepEnemyTo(enemy, rx, ry, ctx, now);
          return false;
        }
      }
      if (!canAttack) {
        return false;
      }
      enemy.lungeX = (ctx.player.x - enemy.x) * 0.35;
      enemy.lungeY = (ctx.player.y - enemy.y) * 0.35;
      ctx.onDamagePlayer(Math.max(1, enemy.atk - 1), now);
      return true;
    }
    if (dist <= 4.6 && hasSight) {
      this.moveTowardTarget(enemy, { x: ctx.player.x, y: ctx.player.y }, false, ctx, now);
    }
    return false;
  }

  private processGhostTurn(
    enemy: EnemyEntity,
    manhattan: number,
    dist: number,
    canAttack: boolean,
    ctx: EnemyTurnContext,
    now: number
  ): boolean {
    const insideWall = ctx.tiles[enemy.y][enemy.x] === 'WALL';
    if (manhattan === 1 && !insideWall) {
      if (!canAttack) {
        return false;
      }
      enemy.lungeX = (ctx.player.x - enemy.x) * 0.44;
      enemy.lungeY = (ctx.player.y - enemy.y) * 0.44;
      ctx.onDamagePlayer(enemy.atk, now);
      return true;
    }
    if (dist <= 4.6) {
      this.moveTowardTarget(enemy, { x: ctx.player.x, y: ctx.player.y }, true, ctx, now);
    }
    return false;
  }

  private isProjectilePathClear(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ctx: EnemyTurnContext
  ): boolean {
    const stepX = Math.sign(x1 - x0);
    const stepY = Math.sign(y1 - y0);
    let cx = x0 + stepX;
    let cy = y0 + stepY;
    while (cx !== x1 || cy !== y1) {
      if (ctx.enemies.some(other => other.x === cx && other.y === cy)) {
        return false;
      }
      if (ctx.rubble.some(r => r.x === cx && r.y === cy)) {
        return false;
      }
      if (ctx.gates.some(g => g.x === cx && g.y === cy && !g.isOpen)) {
        return false;
      }
      cx += stepX;
      cy += stepY;
    }
    return true;
  }

  private moveTowardTarget(
    enemy: EnemyEntity,
    target: Point,
    phaseWalls: boolean,
    ctx: EnemyTurnContext,
    now: number
  ): boolean {
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    const candidates: Point[] =
      Math.abs(dx) >= Math.abs(dy)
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
      const crate = ctx.crates.find(c => c.x === step.x && c.y === step.y);
      if (crate && enemy.kind !== 'SLIME') {
        enemy.lungeX = (step.x - enemy.x) * 0.35;
        enemy.lungeY = (step.y - enemy.y) * 0.35;
        ctx.onEnemyHitCrate(enemy, crate, now);
        return true;
      }
      const rubble = ctx.rubble.find(r => r.x === step.x && r.y === step.y);
      if (rubble && enemy.kind !== 'SLIME') {
        enemy.lungeX = (step.x - enemy.x) * 0.35;
        enemy.lungeY = (step.y - enemy.y) * 0.35;
        ctx.onEnemyHitRubble(enemy, rubble, now);
        return true;
      }
      if (this.canOccupy(step.x, step.y, phaseWalls, ctx)) {
        this.stepEnemyTo(enemy, step.x, step.y, ctx, now);
        return true;
      }
    }
    return false;
  }

  private stepEnemyTo(
    enemy: EnemyEntity,
    nx: number,
    ny: number,
    ctx: EnemyTurnContext,
    now: number
  ): void {
    enemy.x = nx;
    enemy.y = ny;
    if (enemy.kind !== 'SLIME') {
      const item = ctx.items.find(it => it.x === nx && it.y === ny);
      if (item) {
        ctx.onEnemyCollectItem(enemy, item, now);
      }
    }
  }

  private moveRandomly(enemy: EnemyEntity, ctx: EnemyTurnContext): void {
    const dirs: Point[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 }
    ];
    const dir = dirs[Math.floor(Math.random() * dirs.length)];
    const nx = enemy.x + dir.x;
    const ny = enemy.y + dir.y;
    if (this.canOccupy(nx, ny, false, ctx)) {
      enemy.x = nx;
      enemy.y = ny;
    }
  }

  private canOccupy(x: number, y: number, phaseWalls: boolean, ctx: EnemyTurnContext): boolean {
    const rows = ctx.tiles.length;
    const cols = ctx.tiles[0]?.length ?? 0;
    if (x <= 0 || x >= cols - 1 || y <= 0 || y >= rows - 1) {
      return false;
    }
    if (!phaseWalls && ctx.tiles[y][x] !== 'FLOOR') {
      return false;
    }
    if (!phaseWalls && ctx.crates.some(crate => crate.x === x && crate.y === y)) {
      return false;
    }
    if (!phaseWalls && ctx.rubble.some(r => r.x === x && r.y === y)) {
      return false;
    }
    if (!phaseWalls && ctx.gates.some(g => g.x === x && g.y === y && !g.isOpen)) {
      return false;
    }
    if (!phaseWalls && ctx.crystals.some(c => !c.broken && c.x === x && c.y === y)) {
      return false;
    }
    if (ctx.player.x === x && ctx.player.y === y) {
      return false;
    }
    if (ctx.exitPos.x === x && ctx.exitPos.y === y) {
      return false;
    }
    return !ctx.enemies.some(other => other.x === x && other.y === y);
  }
}
