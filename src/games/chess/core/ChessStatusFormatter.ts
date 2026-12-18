import { ChessRules } from './ChessRules.js';
import { GameOutcome, PieceColor } from './Types.js';

export class ChessStatusFormatter {

  public formatPlayerTurn(rules: ChessRules, playerColor: PieceColor): string {
    if (rules.getTurn() !== playerColor) {
      return 'Бот думает...';
    }
    const checkSuffix = rules.isInCheck(playerColor) ? ' • ШАХ!' : '';
    return `Ваш ход${checkSuffix}`;
  }

  public formatAnalysisOutcome(rules: ChessRules, outcome: GameOutcome): string {
    if (outcome.status === 'CHECKMATE') {
      return `Обдумывание: Мат (${outcome.winner === 'w' ? 'Белые' : 'Чёрные'})`;
    }
    if (outcome.status !== 'PLAYING') {
      return 'Обдумывание: Ничья';
    }
    const turnName = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
    const checkTag = rules.isInCheck(rules.getTurn()) ? ' • ШАХ!' : '';
    return `Обдумывание: ход ${turnName}${checkTag}`;
  }

  public formatNavigation(
    rules: ChessRules,
    currentPly: number,
    totalPlies: number,
    isReplayMode: boolean,
    isAnalysisMode: boolean,
    isAtEnd: boolean,
    isFinished: boolean,
    playerColor: PieceColor
  ): string | null {
    if (isReplayMode) {
      return `Просмотр партии: ход ${currentPly} из ${totalPlies}`;
    }
    if (!isAtEnd) {
      return `Просмотр хода ${currentPly}/${totalPlies}`;
    }
    if (isAnalysisMode) {
      const turnName = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      return `Обдумывание: ход ${turnName}`;
    }
    if (!isFinished) {
      return this.formatPlayerTurn(rules, playerColor);
    }
    return null;
  }
}
