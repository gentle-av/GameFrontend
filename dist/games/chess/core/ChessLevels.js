export const CHESS_LEVELS = [
    { level: 1, title: 'Новичок I', elo: 600, engineLabel: 'Fairy-SF' },
    { level: 2, title: 'Новичок II', elo: 650, engineLabel: 'Fairy-SF' },
    { level: 3, title: 'Новичок III', elo: 700, engineLabel: 'Fairy-SF' },
    { level: 4, title: 'Ученик I', elo: 750, engineLabel: 'Fairy-SF' },
    { level: 5, title: 'Ученик II', elo: 800, engineLabel: 'Fairy-SF' },
    { level: 6, title: 'Ученик III', elo: 850, engineLabel: 'Fairy-SF' },
    { level: 7, title: 'Любитель I', elo: 900, engineLabel: 'Fairy-SF' },
    { level: 8, title: 'Любитель II', elo: 950, engineLabel: 'Fairy-SF' },
    { level: 9, title: 'Любитель III', elo: 1000, engineLabel: 'Fairy-SF' },
    { level: 10, title: 'Любитель IV', elo: 1050, engineLabel: 'Fairy-SF' },
    { level: 11, title: 'Клубный I', elo: 1100, engineLabel: 'Fairy-SF' },
    { level: 12, title: 'Клубный II', elo: 1150, engineLabel: 'Fairy-SF' },
    { level: 13, title: 'Клубный III', elo: 1200, engineLabel: 'Fairy-SF' },
    { level: 14, title: 'Клубный IV', elo: 1250, engineLabel: 'Fairy-SF' },
    { level: 15, title: 'III разряд I', elo: 1300, engineLabel: 'Fairy-SF' },
    { level: 16, title: 'III разряд II', elo: 1350, engineLabel: 'Stockfish' },
    { level: 17, title: 'III разряд III', elo: 1400, engineLabel: 'Stockfish' },
    { level: 18, title: 'II разряд I', elo: 1475, engineLabel: 'Stockfish' },
    { level: 19, title: 'II разряд II', elo: 1550, engineLabel: 'Stockfish' },
    { level: 20, title: 'I разряд I', elo: 1625, engineLabel: 'Stockfish' },
    { level: 21, title: 'I разряд II', elo: 1700, engineLabel: 'Stockfish' },
    { level: 22, title: 'I разряд III', elo: 1800, engineLabel: 'Stockfish' },
    { level: 23, title: 'КМС I', elo: 1900, engineLabel: 'Stockfish' },
    { level: 24, title: 'КМС II', elo: 2000, engineLabel: 'Stockfish' }
];
export const MAX_CHESS_LEVEL = CHESS_LEVELS.length;
export function getChessLevelInfo(level) {
    const idx = Math.min(CHESS_LEVELS.length - 1, Math.max(0, level - 1));
    return CHESS_LEVELS[idx];
}
//# sourceMappingURL=ChessLevels.js.map