import { DungeonItem, EnemyEntity, PlayerState } from '../core/Types.js';

export interface CombatContext {
  player: PlayerState;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  floor: number;
  addScore: (points: number) => void;
  setEnemies: (enemies: EnemyEntity[]) => void;
  setItems: (items: DungeonItem[]) => void;
  onFloatingText: (x: number, y: number, text: string, color: string, now: number) => void;
  onPlayerDied: () => void;
}

export class CombatResolver {
  private nextDropId: number = 10000;

  public attackEnemy(enemy: EnemyEntity, ctx: CombatContext, now: number): void {
    const damage = Math.max(1, ctx.player.atk - enemy.def);
    enemy.hp -= damage;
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

  public dealDamageToPlayer(rawAtk: number, ctx: CombatContext, now: number): void {
    const dmg = Math.max(1, rawAtk - ctx.player.def);
    ctx.player.hp = Math.max(0, ctx.player.hp - dmg);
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
      ctx.onFloatingText(x, y, 'КЛЮЧ!', '#fabd2f', now);
    } else if (item.kind === 'POTION') {
      const healed = Math.min(ctx.player.maxHp - ctx.player.hp, 8);
      ctx.player.hp += healed;
      ctx.addScore(15);
      ctx.onFloatingText(x, y, healed > 0 ? `+${healed} HP` : 'MAX HP', '#b8bb26', now);
    } else if (item.kind === 'SWORD') {
      ctx.player.atk += 1;
      ctx.addScore(35);
      ctx.onFloatingText(x, y, '+1 АТК', '#fe8019', now);
    } else if (item.kind === 'SHIELD') {
      ctx.player.def += 1;
      const healed = Math.min(ctx.player.maxHp - ctx.player.hp, 4);
      ctx.player.hp += healed;
      ctx.addScore(35);
      ctx.onFloatingText(
        x,
        y,
        healed > 0 ? `+1 ЗАЩ • +${healed} HP` : '+1 ЗАЩ',
        '#83a598',
        now
      );
    }
  }

  private dropBossLoot(x: number, y: number, ctx: CombatContext, now: number): void {
    const filtered = ctx.items.filter(item => !(item.x === x && item.y === y));
    filtered.push({ id: this.nextDropId++, kind: 'KEY', x, y });
    ctx.setItems(filtered);
    ctx.onFloatingText(x, y, 'КЛЮЧ ВЫПАЛ!', '#fabd2f', now);
  }
}
