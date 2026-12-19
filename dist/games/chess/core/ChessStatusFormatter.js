export class ChessStatusFormatter {
    formatPlayerTurn(rules, playerColor, isTwoPlayers = false) {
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
    formatAnalysisOutcome(rules, outcome) {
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
    formatNavigation(rules, currentPly, totalPlies, isReplayMode, isAnalysisMode, isAtEnd, isFinished, playerColor, isTwoPlayers = false) {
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
//# sourceMappingURL=ChessStatusFormatter.js.map