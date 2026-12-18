export class ChessStatusFormatter {
    formatPlayerTurn(rules, playerColor) {
        if (rules.getTurn() !== playerColor) {
            return 'Бот думает...';
        }
        const checkSuffix = rules.isInCheck(playerColor) ? ' • ШАХ!' : '';
        return `Ваш ход${checkSuffix}`;
    }
    formatAnalysisOutcome(rules, outcome) {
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
    formatNavigation(rules, currentPly, totalPlies, isReplayMode, isAnalysisMode, isAtEnd, isFinished, playerColor) {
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
//# sourceMappingURL=ChessStatusFormatter.js.map