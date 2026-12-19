import { getChessLevelInfo, MAX_CHESS_LEVEL, TWO_PLAYERS_LEVEL } from './ChessLevels.js';
export class ChessMatchEvaluator {
    evaluate(outcome, playerColor, selectedLevel, unlockedLevel, totalPlies, movePoints) {
        const info = getChessLevelInfo(selectedLevel);
        const movesCount = Math.ceil(totalPlies / 2);
        const safeMovePoints = Math.max(0, movePoints);
        if (selectedLevel === TWO_PLAYERS_LEVEL) {
            if (outcome.status === 'CHECKMATE') {
                const winnerLabel = outcome.winner === 'w' ? 'Белые' : 'Чёрные';
                const resultCode = outcome.winner === playerColor ? 'WIN' : 'LOSS';
                return {
                    resultCode,
                    score: safeMovePoints,
                    movesCount,
                    nextUnlockedLevel: unlockedLevel,
                    statusText: `Мат! Победили ${winnerLabel}`
                };
            }
            const statusText = outcome.status === 'STALEMATE' ? 'Ничья (Пат) • 2 игрока' : 'Ничья • 2 игрока';
            return {
                resultCode: 'DRAW',
                score: safeMovePoints,
                movesCount,
                nextUnlockedLevel: unlockedLevel,
                statusText
            };
        }
        if (outcome.status === 'CHECKMATE') {
            if (outcome.winner === playerColor) {
                const nextUnlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(unlockedLevel, selectedLevel + 1));
                const unlockedNew = nextUnlockedLevel > unlockedLevel;
                const winBonus = info.elo + Math.max(50, 300 - movesCount * 3);
                const score = winBonus + safeMovePoints;
                const statusText = unlockedNew
                    ? `Победа (+${score})! Открыт ур. ${nextUnlockedLevel}`
                    : `Победа над ур. ${selectedLevel}! Счёт: ${score}`;
                return { resultCode: 'WIN', score, movesCount, nextUnlockedLevel, statusText };
            }
            const score = Math.round(safeMovePoints * 0.5);
            return {
                resultCode: 'LOSS',
                score,
                movesCount,
                nextUnlockedLevel: unlockedLevel,
                statusText: `Мат. Вы проиграли (за ходы: ${score})`
            };
        }
        const drawBonus = Math.round(info.elo * 0.35);
        const score = drawBonus + safeMovePoints;
        const statusText = outcome.status === 'STALEMATE'
            ? `Ничья (Пат) • Счёт: ${score}`
            : `Ничья • Счёт: ${score}`;
        return {
            resultCode: 'DRAW',
            score,
            movesCount,
            nextUnlockedLevel: unlockedLevel,
            statusText
        };
    }
}
//# sourceMappingURL=ChessMatchEvaluator.js.map