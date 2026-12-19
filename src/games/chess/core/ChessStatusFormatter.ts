import { ChessRules } from './ChessRules.js';
import { GameOutcome, PieceColor } from './Types.js';

export class ChessStatusFormatter {

  public formatPlayerTurn(rules: ChessRules, playerColor: PieceColor, isTwoPlayers: boolean = false): string {
    if (isTwoPlayers) {
      const sideLabel = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      const checkSuffix = rules.isInCheck(rules.getTurn()) ? ' • ШАХ!' : '';
      return `Ход ${sideLabel}${checkSuffix}`;
    }
    if (rules.getTurn() !== playerColor) {
      return 'Бот думает...';
    }
    const checkSuffix = rules.isInCheck(playerColor) ? ' • ШАХ!' : '';
    return `Ваш ход${checkSuffix}`;
  }

  public formatAnalysisOutcome(rules: ChessRules, outcome: GameOutcome): string {
    if (outcome.status === 'CHECKMATE') {
      return `Анализ: Мат (${outcome.winner === 'w' ? 'Белые' : 'Чёрные'})`;
    }
    if (outcome.status !== 'PLAYING') {
      return 'Анализ: Ничья';
    }
    const turnName = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
    const checkTag = rules.isInCheck(rules.getTurn()) ? ' • ШАХ!' : '';
    return `Анализ: ход ${turnName}${checkTag}`;
  }

  public formatNavigation(
    rules: ChessRules,
    currentPly: number,
    totalPlies: number,
    isReplayMode: boolean,
    isAnalysisMode: boolean,
    isAtEnd: boolean,
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): string | null {
    if (isReplayMode) {
      return `Повтор: ${currentPly}/${totalPlies}`;
    }
    if (!isAtEnd) {
      return `Ход ${currentPly}/${totalPlies}`;
    }
    if (isAnalysisMode) {
      const turnName = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      return `Анализ: ход ${turnName}`;
    }
    if (!isFinished) {
      return this.formatPlayerTurn(rules, playerColor, isTwoPlayers);
    }
    return null;
  }
}
