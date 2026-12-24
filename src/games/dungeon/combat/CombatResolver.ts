import { DungeonCrate, DungeonItem, EnemyEntity, EnemyKind, PlayerState } from '../core/Types.js';

export interface CombatContext {
  player: PlayerState;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  crates: DungeonCrate[];
  floor: number;
  addScore: (points: number) => void;
  setEnemies: (enemies: EnemyEntity[]) => void;
  setItems: (items: DungeonItem[]) => void;
  setCrates: (crates: DungeonCrate[]) => void;
  onFloatingText: (x: number, y: number, text: string, color: string, now: number) => void;
  onPlayerDied: () => void;
  onPlayerDamaged?: () => void;
  onEnemyHit?: (kind: EnemyKind) => void;
  onCrateHit?: () => void;
  onCrateBroken?: () => void;
  onKeyCollected?: () => void;
  onHealCollected?: () => void;
  onSwordCollected?: () => void;
  onShieldCollected?: () => void;
}

export class CombatResolver {
  private nextDropId: number = 10000;

  public attackEnemy(enemy: EnemyEntity, ctx: CombatContext, now: number): void {
    const damage = Math.max(1, ctx.player.atk - enemy.def);
    enemy.hp -= damage;
    ctx.onEnemyHit?.(enemy.kind);
    ctx.onFloatingText(enemy.x, enemy.y, `-${damage}`, '#fabd2f', now);
    if (enemy.hp <= 0) {
      ctx.addScore(enemy.scoreValue);
      ctx.setEnemies(ctx.enemies.filter(item => item.id !== enemy.id));
      ctx.onFloatingText(enemy.x, enemy.y, `+${enemy.scoreValue}`, '#b8bb26', now);
      if (enemy.dropsKey) {
        this.dropBossLoot(enemy.x, enemy.y, ctx, now);
      }
    }
  }

  private spawnCrateLoot(x: number, y: number, ctx: CombatContext): void {
    const filtered = ctx.items.filter(item => !(item.x === x && item.y === y));
    const roll = Math.random();
    const kind: DungeonItem['kind'] = roll < 0.5 ? 'FEAST' : roll < 0.8 ? 'SWORD' : 'SHIELD';
    filtered.push({ id: this.nextDropId++, kind, x, y });
    ctx.setItems(filtered);
  }

  public dealDamageToPlayer(rawAtk: number, ctx: CombatContext, now: number): void {
    const dmg = Math.max(1, rawAtk - ctx.player.def);
    ctx.player.hp = Math.max(0, ctx.player.hp - dmg);
    ctx.onPlayerDamaged?.();
    ctx.onFloatingText(ctx.player.x, ctx.player.y, `-${dmg}`, '#fb4934', now);
    if (ctx.player.hp <= 0) {
      ctx.onPlayerDied();
    }
  }

  public collectItemAt(x: number, y: number, ctx: CombatContext, now: number): void {
    const index = ctx.items.findIndex(item => item.x === x && item.y === y);
    if (index === -1) {
      return;
    }
    const item = ctx.items[index];
    const remaining = [...ctx.items];
    remaining.splice(index, 1);
    ctx.setItems(remaining);
    if (item.kind === 'KEY') {
      ctx.player.hasKey = true;
      ctx.addScore(50 * ctx.floor);
      ctx.onKeyCollected?.();
      ctx.onFloatingText(x, y, 'КЛЮЧ!', '#fabd2f', now);
    } else if (item.kind === 'POTION') {
      const healed = Math.min(ctx.player.maxHp - ctx.player.hp, 8);
      ctx.player.hp += healed;
      ctx.addScore(15);
      ctx.onHealCollected?.();
      ctx.onFloatingText(x, y, healed > 0 ? `+${healed} HP` : 'MAX HP', '#b8bb26', now);
    } else if (item.kind === 'FEAST') {
      ctx.player.maxHp += 2;
      const healed = Math.min(ctx.player.maxHp - ctx.player.hp, 12);
      ctx.player.hp += healed;
      ctx.addScore(45);
      ctx.onHealCollected?.();
      ctx.onFloatingText(x, y, `+2 MAX • +${healed} HP`, '#b8bb26', now);
    } else if (item.kind === 'SWORD') {
      ctx.player.atk += 1;
      ctx.addScore(35);
      ctx.onSwordCollected?.();
      ctx.onFloatingText(x, y, '+1 АТК', '#fe8019', now);
    } else if (item.kind === 'SHIELD') {
      ctx.player.def += 1;
      const healed = Math.min(ctx.player.maxHp - ctx.player.hp, 4);
      ctx.player.hp += healed;
      ctx.addScore(35);
      ctx.onShieldCollected?.();
      ctx.onFloatingText(
        x,
        y,
        healed > 0 ? `+1 ЗАЩ • +${healed} HP` : '+1 ЗАЩ',
        '#83a598',
        now
      );
    }
  }

  public hitCrate(crate: DungeonCrate, ctx: CombatContext, now: number): void {
    const power = Math.max(1, ctx.player.atk + ctx.player.def);
    crate.hp = Math.max(0, crate.hp - power);
    if (crate.hp > 0) {
      ctx.onCrateHit?.();
      ctx.onFloatingText(crate.x, crate.y, `-${power} (${crate.hp}/${crate.maxHp})`, '#fe8019', now);
      return;
    }
    ctx.onCrateBroken?.();
    ctx.setCrates(ctx.crates.filter(item => item.id !== crate.id));
    const bonusScore = 40 * ctx.floor;
    ctx.addScore(bonusScore);
    ctx.onFloatingText(crate.x, crate.y, `ВСКРЫТ! +${bonusScore}`, '#fabd2f', now);
    this.spawnCrateLoot(crate.x, crate.y, ctx);
  }

  private dropBossLoot(x: number, y: number, ctx: CombatContext, now: number): void {
    const filtered = ctx.items.filter(item => !(item.x === x && item.y === y));
    filtered.push({ id: this.nextDropId++, kind: 'KEY', x, y });
    ctx.setItems(filtered);
    ctx.onFloatingText(x, y, 'КЛЮЧ ВЫПАЛ!', '#fabd2f', now);
  }
}
