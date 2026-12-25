import {
  DungeonCrate,
  DungeonGate,
  DungeonItem,
  DungeonRubble,
  EnemyEntity,
  EnemyKind,
  PlayerState
} from '../core/Types.js';

export interface CombatContext {
  player: PlayerState;
  enemies: EnemyEntity[];
  items: DungeonItem[];
  crates: DungeonCrate[];
  rubble: DungeonRubble[];
  gates: DungeonGate[];
  floor: number;
  addScore: (points: number) => void;
  setEnemies: (enemies: EnemyEntity[]) => void;
  setItems: (items: DungeonItem[]) => void;
  setCrates: (crates: DungeonCrate[]) => void;
  setRubble: (rubble: DungeonRubble[]) => void;
  setGates: (gates: DungeonGate[]) => void;
  onFloatingText: (x: number, y: number, text: string, color: string, now: number) => void;
  onPlayerDied: () => void;
  onPlayerDamaged?: () => void;
  onEnemyHit?: (kind: EnemyKind) => void;
  onEnemyKilled?: () => void;
  onCrateHit?: () => void;
  onCrateBroken?: () => void;
  onRubbleHit?: () => void;
  onKeyCollected?: () => void;
  onGateKeyCollected?: () => void;
  onKeyTheft?: (x: number, y: number) => void;
  onGateOpened?: () => void;
  onGateKicked?: () => void;
  onLockedDoorTried?: () => void;
  onHealCollected?: () => void;
  onPoisonCollected?: () => void;
  onSwordCollected?: () => void;
  onCursedSwordCollected?: () => void;
  onShieldCollected?: () => void;
  onRustyShieldCollected?: () => void;
  onRelocateKey?: (kind: 'KEY' | 'GATE_KEY') => void;
  onFloorBossDefeated?: (now: number) => void;
}

export class CombatResolver {
  private nextDropId: number = 10000;

  public attackEnemy(enemy: EnemyEntity, ctx: CombatContext, now: number): void {
    const isAmbush = ctx.player.heroClass === 'RANGER' && enemy.hp === enemy.maxHp;
    const bonusAtk = isAmbush ? 2 : 0;
    const damage = Math.max(1, ctx.player.atk + bonusAtk - enemy.def);
    enemy.hp -= damage;
    ctx.onEnemyHit?.(enemy.kind);
    const dmgLabel = isAmbush ? `-${damage} (ЗАСАДА!)` : '-' + damage;
    ctx.onFloatingText(enemy.x, enemy.y, dmgLabel, isAmbush ? '#fe8019' : '#fabd2f', now);
    if (enemy.hp <= 0) {
      ctx.addScore(enemy.scoreValue);
      ctx.setEnemies(ctx.enemies.filter(item => item.id !== enemy.id));
      ctx.onEnemyKilled?.();
      ctx.onFloatingText(enemy.x, enemy.y, '+' + enemy.scoreValue, '#b8bb26', now);
      this.dropEnemyLoot(enemy, ctx, now);
      if (enemy.isFloorBoss) {
        ctx.onFloorBossDefeated?.(now);
      }
    }
  }

  private dropEnemyLoot(enemy: EnemyEntity, ctx: CombatContext, now: number): void {
    const keysToDrop: ('KEY' | 'GATE_KEY')[] = [...(enemy.carriedKeys ?? [])];
    if (enemy.dropsKey && !keysToDrop.includes('KEY')) {
      keysToDrop.push('KEY');
    }
    if (keysToDrop.length === 0) {
      return;
    }
    const updated = ctx.items.filter(item => !(item.x === enemy.x && item.y === enemy.y));
    keysToDrop.forEach(kind => {
      updated.push({ id: this.nextDropId++, kind, x: enemy.x, y: enemy.y });
    });
    ctx.setItems(updated);
    ctx.onFloatingText(enemy.x, enemy.y, 'КЛЮЧ ВЫПАЛ!', '#fabd2f', now);
  }

  public hitRubble(rubble: DungeonRubble, ctx: CombatContext, now: number): void {
    const basePower = Math.max(1, ctx.player.atk + ctx.player.def);
    const power = ctx.player.heroClass === 'DWARF' ? basePower * 2 : basePower;
    rubble.hp = Math.max(0, rubble.hp - power);
    if (rubble.hp > 0) {
      ctx.onRubbleHit?.();
      ctx.onFloatingText(
        rubble.x,
        rubble.y,
        `ЗАВАЛ -${power} (${rubble.hp}/${rubble.maxHp})`,
        '#a89984',
        now
      );
      return;
    }
    ctx.onRubbleHit?.();
    ctx.setRubble(ctx.rubble.filter(item => item.id !== rubble.id));
    const bonusScore = 25 * ctx.floor;
    ctx.addScore(bonusScore);
    ctx.onFloatingText(rubble.x, rubble.y, `РАСЧИЩЕНО! +${bonusScore}`, '#b8bb26', now);
    if (Math.random() < 0.35) {
      const kind: DungeonItem['kind'] = Math.random() < 0.65 ? 'POTION' : 'SWORD';
      const filtered = ctx.items.filter(it => !(it.x === rubble.x && it.y === rubble.y));
      filtered.push({ id: this.nextDropId++, kind, x: rubble.x, y: rubble.y });
      ctx.setItems(filtered);
    }
  }

  public interactGate(gate: DungeonGate, ctx: CombatContext, now: number): boolean {
    if (gate.isOpen) {
      return true;
    }
    if (ctx.player.gateKeys > 0) {
      ctx.player.gateKeys -= 1;
      gate.isOpen = true;
      ctx.onGateOpened?.();
      ctx.onFloatingText(gate.x, gate.y, 'РЕШЁТКА ОТКРЫТА', '#8ec07c', now);
      return true;
    }
    ctx.onLockedDoorTried?.();
    ctx.onFloatingText(gate.x, gate.y, 'НУЖЕН КЛЮЧ ОТ РЕШЁТКИ', '#fb4934', now);
    return false;
  }

  public applyArtifactToEnemy(
    enemy: EnemyEntity,
    item: DungeonItem,
    ctx: CombatContext,
    now: number
  ): void {
    const remaining = ctx.items.filter(it => it.id !== item.id);
    ctx.setItems(remaining);
    if (item.kind === 'KEY' || item.kind === 'GATE_KEY') {
      enemy.carriedKeys = [...(enemy.carriedKeys ?? []), item.kind];
      ctx.onKeyTheft?.(enemy.x, enemy.y);
      const label = item.kind === 'KEY' ? 'ВРАГ УКРАЛ КЛЮЧ!' : 'ВРАГ ВЗЯЛ КЛЮЧ ОТ РЕШЁТКИ!';
      ctx.onFloatingText(enemy.x, enemy.y, label, '#fabd2f', now);
      return;
    }
    if (item.kind === 'POTION') {
      const healed = Math.min(enemy.maxHp - enemy.hp, 8);
      enemy.hp += healed;
      ctx.onFloatingText(enemy.x, enemy.y, `ВРАГ +${healed} HP`, '#fb4934', now);
    } else if (item.kind === 'FEAST') {
      enemy.maxHp += 2;
      const healed = Math.min(enemy.maxHp - enemy.hp, 12);
      enemy.hp += healed;
      ctx.onFloatingText(enemy.x, enemy.y, `ВРАГ +2 MAX HP`, '#fb4934', now);
    } else if (item.kind === 'SWORD') {
      enemy.atk += 1;
      ctx.onFloatingText(enemy.x, enemy.y, 'ВРАГ +1 АТК!', '#fe8019', now);
    } else if (item.kind === 'SHIELD') {
      enemy.def += 1;
      const healed = Math.min(enemy.maxHp - enemy.hp, 4);
      enemy.hp += healed;
      ctx.onFloatingText(enemy.x, enemy.y, 'ВРАГ +1 ЗАЩ!', '#83a598', now);
    } else if (item.kind === 'POISON') {
      const dmg = Math.min(enemy.hp - 1, 3 + ctx.floor);
      enemy.hp = Math.max(1, enemy.hp - dmg);
      ctx.onFloatingText(enemy.x, enemy.y, `ВРАГ ОТРАВЛЕН -${dmg}`, '#b8bb26', now);
    } else if (item.kind === 'CURSED_SWORD') {
      enemy.atk = Math.max(1, enemy.atk - 1);
      ctx.onFloatingText(enemy.x, enemy.y, 'ВРАГ ПРОКЛЯТ -1 АТК', '#d3869b', now);
    } else if (item.kind === 'CURSED_SHIELD') {
      enemy.def = Math.max(0, enemy.def - 1);
      ctx.onFloatingText(enemy.x, enemy.y, 'ВРАГ ПРОКЛЯТ -1 ЗАЩ', '#d3869b', now);
    }
  }

  public enemyHitCrate(
    enemy: EnemyEntity,
    crate: DungeonCrate,
    ctx: CombatContext,
    now: number
  ): void {
    const power = Math.max(1, enemy.atk + enemy.def);
    crate.hp = Math.max(0, crate.hp - power);
    if (crate.hp > 0) {
      ctx.onFloatingText(crate.x, crate.y, `-${power}`, '#fe8019', now);
      return;
    }
    ctx.setCrates(ctx.crates.filter(item => item.id !== crate.id));
    ctx.onFloatingText(crate.x, crate.y, 'ВРАГ ВСКРЫЛ ЛАРЁК!', '#fb4934', now);
    this.spawnCrateLoot(crate.x, crate.y, ctx);
  }

  public enemyHitRubble(
    enemy: EnemyEntity,
    rubble: DungeonRubble,
    ctx: CombatContext,
    now: number
  ): void {
    const power = Math.max(1, enemy.atk + enemy.def);
    rubble.hp = Math.max(0, rubble.hp - power);
    if (rubble.hp <= 0) {
      ctx.setRubble(ctx.rubble.filter(item => item.id !== rubble.id));
      ctx.onFloatingText(rubble.x, rubble.y, 'ВРАГ РАЗОБРАЛ ЗАВАЛ', '#a89984', now);
    }
  }

  public enemyInteractGate(
    enemy: EnemyEntity,
    gate: DungeonGate,
    ctx: CombatContext,
    now: number
  ): boolean {
    void enemy;
    void gate;
    void ctx;
    void now;
    return false;
  }

  private spawnCrateLoot(x: number, y: number, ctx: CombatContext): void {
    const filtered = ctx.items.filter(item => !(item.x === x && item.y === y));
    const curseChance = Math.min(0.45, 0.28 + ctx.floor * 0.03);
    if (Math.random() < curseChance) {
      const curseRoll = Math.random();
      const curseKind: DungeonItem['kind'] =
        curseRoll < 0.4 ? 'POISON' : curseRoll < 0.72 ? 'CURSED_SWORD' : 'CURSED_SHIELD';
      filtered.push({ id: this.nextDropId++, kind: curseKind, x, y });
      ctx.setItems(filtered);
      return;
    }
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
    const indices = ctx.items
      .map((item, idx) => (item.x === x && item.y === y ? idx : -1))
      .filter(idx => idx !== -1);
    if (indices.length === 0) {
      return;
    }
    const collected = indices.map(idx => ctx.items[idx]);
    const indexSet = new Set(indices);
    ctx.setItems(ctx.items.filter((_, idx) => !indexSet.has(idx)));
    const mageHealBonus = ctx.player.heroClass === 'MAGE' ? 1 : 0;
    for (const item of collected) {
      if (item.kind === 'KEY') {
        ctx.player.hasKey = true;
        ctx.addScore(50 * ctx.floor);
        ctx.onKeyCollected?.();
        ctx.onFloatingText(x, y, 'КЛЮЧ ОТ ЛЕСТНИЦЫ!', '#fabd2f', now);
      } else if (item.kind === 'GATE_KEY') {
        ctx.player.gateKeys += 1;
        ctx.addScore(25 * ctx.floor);
        ctx.onGateKeyCollected?.();
        ctx.onFloatingText(x, y, 'КЛЮЧ ОТ РЕШЁТКИ', '#8ec07c', now);
      } else if (item.kind === 'POTION') {
        const potionPower = Math.max(2, 8 - Math.floor((ctx.floor - 1) / 2)) + mageHealBonus;
        const healed = Math.min(ctx.player.maxHp - ctx.player.hp, potionPower);
        ctx.player.hp += healed;
        ctx.addScore(15);
        ctx.onHealCollected?.();
        ctx.onFloatingText(x, y, healed > 0 ? `+${healed} HP` : 'MAX HP', '#b8bb26', now);
      } else if (item.kind === 'FEAST') {
        const maxBonus = ctx.floor <= 3 ? 2 : 0;
        ctx.player.maxHp += maxBonus;
        const feastPower = Math.max(3, 12 - (ctx.floor - 1)) + mageHealBonus;
        const healed = Math.min(ctx.player.maxHp - ctx.player.hp, feastPower);
        ctx.player.hp += healed;
        ctx.addScore(45);
        ctx.onHealCollected?.();
        const text =
          maxBonus > 0 ? `+${maxBonus} MAX • +${healed} HP` : healed > 0 ? `+${healed} HP` : 'MAX HP';
        ctx.onFloatingText(x, y, text, '#b8bb26', now);
      } else if (item.kind === 'SWORD') {
        ctx.player.atk += 1;
        ctx.addScore(35);
        ctx.onSwordCollected?.();
        ctx.onFloatingText(x, y, '+1 АТК', '#fe8019', now);
      } else if (item.kind === 'SHIELD') {
        ctx.player.def += 1;
        const shieldHeal = ctx.floor <= 4 ? 3 : 1;
        const healed = Math.min(ctx.player.maxHp - ctx.player.hp, shieldHeal);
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
      } else if (item.kind === 'POISON') {
        const poisonDmg = Math.min(ctx.player.hp - 1, 3 + ctx.floor);
        ctx.player.hp = Math.max(1, ctx.player.hp - poisonDmg);
        ctx.onPoisonCollected?.();
        ctx.onFloatingText(x, y, `ЯД! -${poisonDmg} HP`, '#b8bb26', now);
      } else if (item.kind === 'CURSED_SWORD') {
        const lost = ctx.player.atk > 1 ? 1 : 0;
        ctx.player.atk = Math.max(1, ctx.player.atk - 1);
        ctx.onCursedSwordCollected?.();
        ctx.onFloatingText(x, y, lost > 0 ? 'ПРОКЛЯТИЕ: -1 АТК' : 'ПРОКЛЯТЫЙ КЛИНОК', '#fb4934', now);
      } else if (item.kind === 'CURSED_SHIELD') {
        const lost = ctx.player.def > 0 ? 1 : 0;
        ctx.player.def = Math.max(0, ctx.player.def - 1);
        ctx.onRustyShieldCollected?.();
        ctx.onFloatingText(x, y, lost > 0 ? 'ПРОКЛЯТИЕ: -1 ЗАЩ' : 'РЖАВЫЙ ЩИТ', '#d3869b', now);
      } else if (item.kind === 'CURSED_SEAL') {
        ctx.onLockedDoorTried?.();
        if (ctx.player.gateKeys > 0) {
          ctx.player.gateKeys -= 1;
          ctx.onRelocateKey?.('GATE_KEY');
          ctx.onFloatingText(x, y, 'ПЕЧАТЬ: КЛЮЧ ОТ РЕШЁТКИ ПЕРЕНЕСЁН!', '#d3869b', now);
        } else if (ctx.player.hasKey) {
          ctx.player.hasKey = false;
          ctx.onRelocateKey?.('KEY');
          ctx.onFloatingText(x, y, 'ПЕЧАТЬ: ЗОЛОТОЙ КЛЮЧ ПЕРЕНЕСЁН!', '#fb4934', now);
        } else {
          ctx.onFloatingText(x, y, 'ЗАПИРАЮЩАЯ ПЕЧАТЬ!', '#d3869b', now);
        }
      }
    }
  }

  public hitCrate(crate: DungeonCrate, ctx: CombatContext, now: number): void {
    const basePower = Math.max(1, ctx.player.atk + ctx.player.def);
    const power = ctx.player.heroClass === 'DWARF' ? basePower * 2 : basePower;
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
}
