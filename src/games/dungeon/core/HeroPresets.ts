import { HeroClassId } from './Types.js';

export interface HeroPreset {
  id: HeroClassId;
  name: string;
  role: string;
  hp: number;
  atk: number;
  def: number;
  visionRadius: number;
  perk: string;
}

export const HERO_PRESETS: HeroPreset[] = [
  {
    id: 'KNIGHT',
    name: 'Рыцарь',
    role: 'Баланс и броня',
    hp: 20,
    atk: 4,
    def: 2,
    visionRadius: 4.6,
    perk: 'Закалка: +1 ЗАЩ каждые 3 эт. и +2 HP при спуске'
  },
  {
    id: 'RANGER',
    name: 'Следопыт',
    role: 'Дальний свет и скорость',
    hp: 18,
    atk: 5,
    def: 1,
    visionRadius: 5.8,
    perk: 'Зоркость: +0.3 к обзору каждые 2 эт., +2 урона по целым врагам'
  },
  {
    id: 'DWARF',
    name: 'Дварф',
    role: 'Живучесть и мощь',
    hp: 25,
    atk: 5,
    def: 1,
    visionRadius: 4.3,
    perk: 'Каменная кровь: +3 макс. HP каждые 2 эт., ×2 урон по завалам и ларькам'
  },
  {
    id: 'MAGE',
    name: 'Боевой маг',
    role: 'Тайные знания',
    hp: 16,
    atk: 6,
    def: 1,
    visionRadius: 5.2,
    perk: 'Аркана: +1 АТК каждые 3 эт. и +1 HP к эффекту зелий'
  }
];

export function getHeroPreset(id: HeroClassId): HeroPreset {
  return HERO_PRESETS.find(item => item.id === id) ?? HERO_PRESETS[0];
}
