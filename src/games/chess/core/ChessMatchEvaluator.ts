import { getChessLevelInfo } from './ChessLevels.js';
import { GameOutcome, PieceColor } from './Types.js';

export interface EvaluatedMatchResult {
  resultCode: 'WIN' | 'LOSS' | 'DRAW';
  score: number;
  movesCount: number;
  nextUnlockedLevel: number;
  statusText: string;
}

export class ChessMatchEvaluator {

  public evaluate(
    outcome: Exclude<GameOutcome, { status: 'PLAYING' }>,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number,
    totalPlies: number
  ): EvaluatedMatchResult {
    const info = getChessLevelInfo(selectedLevel);
    const movesCount = Math.ceil(totalPlies / 2);
    if (outcome.status === 'CHECKMATE') {
      if (outcome.winner === playerColor) {
        const nextUnlockedLevel = Math.min(20, Math.max(unlockedLevel, selectedLevel + 1));
        const unlockedNew = nextUnlockedLevel > unlockedLevel;
        const score = info.elo + Math.max(50, 400 - movesCount * 4);
        const statusText = unlockedNew
          ? `Победа! Открыт уровень ${nextUnlockedLevel}`
          : `Победа над ур. ${selectedLevel}!`;
        return { resultCode: 'WIN', score, movesCount, nextUnlockedLevel, statusText };
      }
      return {
        resultCode: 'LOSS',
        score: 0,
        movesCount,
        nextUnlockedLevel: unlockedLevel,
        statusText: 'Мат. Вы проиграли'
      };
    }
    const statusText =
      outcome.status === 'STALEMATE' ? 'Ничья (Пат)' : 'Ничья (недостаточно фигур)';
    return {
      resultCode: 'DRAW',
      score: Math.round(info.elo * 0.4),
      movesCount,
      nextUnlockedLevel: unlockedLevel,
      statusText
    };
  }
}
