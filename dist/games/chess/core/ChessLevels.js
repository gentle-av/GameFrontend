export const TWO_PLAYERS_LEVEL = 0;
export const PVP_ONLINE_LEVEL = -1;
export const PUZZLE_TRAINING_LEVEL = -2;
export const CHESS_LEVELS = [
    { level: 1, title: 'Уровень 1', elo: 200, engineLabel: 'Fairy-SF' },
    { level: 2, title: 'Уровень 2', elo: 250, engineLabel: 'Fairy-SF' },
    { level: 3, title: 'Уровень 3', elo: 300, engineLabel: 'Fairy-SF' },
    { level: 4, title: 'Уровень 4', elo: 350, engineLabel: 'Fairy-SF' },
    { level: 5, title: 'Уровень 5', elo: 400, engineLabel: 'Fairy-SF' },
    { level: 6, title: 'Уровень 6', elo: 450, engineLabel: 'Fairy-SF' },
    { level: 7, title: 'Уровень 7', elo: 500, engineLabel: 'Fairy-SF' },
    { level: 8, title: 'Уровень 8', elo: 550, engineLabel: 'Fairy-SF' },
    { level: 9, title: 'Уровень 9', elo: 600, engineLabel: 'Fairy-SF' },
    { level: 10, title: 'Уровень 10', elo: 650, engineLabel: 'Fairy-SF' },
    { level: 11, title: 'Уровень 11', elo: 700, engineLabel: 'Fairy-SF' },
    { level: 12, title: 'Уровень 12', elo: 750, engineLabel: 'Fairy-SF' },
    { level: 13, title: 'Уровень 13', elo: 800, engineLabel: 'Fairy-SF' },
    { level: 14, title: 'Уровень 14', elo: 850, engineLabel: 'Fairy-SF' },
    { level: 15, title: 'Уровень 15', elo: 900, engineLabel: 'Fairy-SF' },
    { level: 16, title: 'Уровень 16', elo: 950, engineLabel: 'Stockfish' },
    { level: 17, title: 'Уровень 17', elo: 1000, engineLabel: 'Stockfish' },
    { level: 18, title: 'Уровень 18', elo: 1050, engineLabel: 'Stockfish' },
    { level: 19, title: 'Уровень 19', elo: 1100, engineLabel: 'Stockfish' },
    { level: 20, title: 'Уровень 20', elo: 1150, engineLabel: 'Stockfish' },
    { level: 21, title: 'Уровень 21', elo: 1200, engineLabel: 'Stockfish' },
    { level: 22, title: 'Уровень 22', elo: 1250, engineLabel: 'Stockfish' },
    { level: 23, title: 'Уровень 23', elo: 1300, engineLabel: 'Stockfish' },
    { level: 24, title: 'Уровень 24', elo: 1350, engineLabel: 'Stockfish' }
];
export const MAX_CHESS_LEVEL = CHESS_LEVELS.length;
export function getChessLevelInfo(level) {
    if (level === PUZZLE_TRAINING_LEVEL) {
        return { level: PUZZLE_TRAINING_LEVEL, title: 'Задачи Stockfish', elo: 0, engineLabel: 'Stockfish' };
    }
    if (level === PVP_ONLINE_LEVEL) {
        return { level: PVP_ONLINE_LEVEL, title: 'Онлайн PvP', elo: 0, engineLabel: 'Игрок' };
    }
    if (level === TWO_PLAYERS_LEVEL) {
        return { level: 0, title: 'Вдвоём', elo: 0, engineLabel: '2 игрока' };
    }
    const idx = Math.min(CHESS_LEVELS.length - 1, Math.max(0, level - 1));
    return CHESS_LEVELS[idx];
}
//# sourceMappingURL=ChessLevels.js.map