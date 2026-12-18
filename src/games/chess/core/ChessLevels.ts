import { ChessLevelInfo } from './Types.js';

export const CHESS_LEVELS: ChessLevelInfo[] = [
  { level: 1, title: 'Новичок I', elo: 600, engineLabel: 'Fairy-SF' },
  { level: 2, title: 'Новичок II', elo: 720, engineLabel: 'Fairy-SF' },
  { level: 3, title: 'Ученик I', elo: 840, engineLabel: 'Fairy-SF' },
  { level: 4, title: 'Ученик II', elo: 960, engineLabel: 'Fairy-SF' },
  { level: 5, title: 'Любитель I', elo: 1060, engineLabel: 'Fairy-SF' },
  { level: 6, title: 'Любитель II', elo: 1150, engineLabel: 'Fairy-SF' },
  { level: 7, title: 'Клубный I', elo: 1230, engineLabel: 'Fairy-SF' },
  { level: 8, title: 'Клубный II', elo: 1300, engineLabel: 'Fairy-SF' },
  { level: 9, title: 'III разряд', elo: 1350, engineLabel: 'Stockfish' },
  { level: 10, title: 'II разряд I', elo: 1450, engineLabel: 'Stockfish' },
  { level: 11, title: 'II разряд II', elo: 1550, engineLabel: 'Stockfish' },
  { level: 12, title: 'I разряд I', elo: 1680, engineLabel: 'Stockfish' },
  { level: 13, title: 'I разряд II', elo: 1800, engineLabel: 'Stockfish' },
  { level: 14, title: 'КМС I', elo: 1950, engineLabel: 'Stockfish' },
  { level: 15, title: 'КМС II', elo: 2100, engineLabel: 'Stockfish' },
  { level: 16, title: 'Мастер ФИДЕ', elo: 2250, engineLabel: 'Stockfish' },
  { level: 17, title: 'Межд. мастер', elo: 2400, engineLabel: 'Stockfish' },
  { level: 18, title: 'Гроссмейстер', elo: 2600, engineLabel: 'Stockfish' },
  { level: 19, title: 'Супер-ГМ', elo: 2850, engineLabel: 'Stockfish' },
  { level: 20, title: 'Stockfish Max', elo: 3500, engineLabel: 'Stockfish' }
];

export function getChessLevelInfo(level: number): ChessLevelInfo {
  const idx = Math.min(CHESS_LEVELS.length - 1, Math.max(0, level - 1));
  return CHESS_LEVELS[idx];
}
