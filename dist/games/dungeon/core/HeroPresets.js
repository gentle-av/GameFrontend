export const HERO_PRESETS = [
    {
        id: 'KNIGHT',
        name: 'Рыцарь',
        role: 'Баланс и броня',
        hp: 20,
        atk: 4,
        def: 2,
        visionRadius: 4.6,
        perk: 'Усиленный щит на старте (+1 ЗАЩ)'
    },
    {
        id: 'RANGER',
        name: 'Следопыт',
        role: 'Дальний свет и скорость',
        hp: 18,
        atk: 5,
        def: 1,
        visionRadius: 5.8,
        perk: 'Яркий факел (обзор 5.8) и высокая атака'
    },
    {
        id: 'DWARF',
        name: 'Дварф',
        role: 'Живучесть и мощь',
        hp: 25,
        atk: 5,
        def: 1,
        visionRadius: 4.3,
        perk: 'Запас здоровья 25 HP и тяжёлая секира'
    },
    {
        id: 'MAGE',
        name: 'Боевой маг',
        role: 'Тайные знания',
        hp: 16,
        atk: 6,
        def: 1,
        visionRadius: 5.2,
        perk: 'Мощный удар посохом (⚔6) и широкий обзор'
    }
];
export function getHeroPreset(id) {
    return HERO_PRESETS.find(item => item.id === id) ?? HERO_PRESETS[0];
}
//# sourceMappingURL=HeroPresets.js.map