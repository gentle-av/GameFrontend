export class ChessPvpMatchRunner {
    constructor() {
        this.pvpMatch = null;
        this.playerColor = 'w';
        this.pvpService = null;
    }
    setService(service) {
        this.pvpService = service;
    }
    isActive() {
        return this.pvpMatch !== null;
    }
    getMatchId() {
        return this.pvpMatch?.id ?? null;
    }
    getPlayerColor() {
        return this.playerColor;
    }
    clear() {
        this.pvpMatch = null;
    }
    attach(match, myUserId) {
        this.pvpMatch = match;
        this.playerColor = match.white_user_id === myUserId ? 'w' : 'b';
        return {
            isFinished: match.status === 'FINISHED',
            playerColor: this.playerColor
        };
    }
    sync(match, rules, navigator, animator) {
        if (!this.pvpMatch || this.pvpMatch.id !== match.id) {
            return { isCurrentMatch: false, boardUpdated: false, lastMove: null, becameFinished: false };
        }
        const prevUci = rules.getUciHistory().join(' ');
        const nextTokens = match.uci_moves.trim().split(/\s+/).filter(Boolean);
        const nextUci = nextTokens.join(' ');
        this.pvpMatch = match;
        let boardUpdated = false;
        let lastMove = null;
        if (nextUci !== prevUci) {
            boardUpdated = true;
            const wasAtEnd = navigator.getNavFlags().atEnd;
            const applied = rules.loadFromUciList(nextTokens);
            navigator.buildLinearFromRules(rules);
            if (wasAtEnd && applied) {
                lastMove = applied;
                const movedPiece = rules.getPiece(applied.to.file, applied.to.rank);
                if (movedPiece) {
                    animator.animateMove(movedPiece, applied, 190);
                }
            }
        }
        return {
            isCurrentMatch: true,
            boardUpdated,
            lastMove,
            becameFinished: match.status === 'FINISHED'
        };
    }
    submitMove(rules, outcome) {
        if (!this.pvpMatch) {
            return { isFinished: false };
        }
        const uciAfter = rules.getUciHistory();
        const sanAfter = rules.getSanHistory();
        const playerMoveUci = uciAfter[uciAfter.length - 1];
        const lastSan = sanAfter[sanAfter.length - 1] ?? playerMoveUci;
        let finishedResult;
        let isFinished = false;
        if (outcome.status === 'CHECKMATE') {
            finishedResult = outcome.winner === this.playerColor ? 'WIN' : 'LOSS';
            isFinished = true;
        }
        else if (outcome.status !== 'PLAYING') {
            finishedResult = 'DRAW';
            isFinished = true;
        }
        void this.pvpService?.submitMove(this.pvpMatch.id, playerMoveUci, lastSan, uciAfter.join(' '), sanAfter.join(' '), finishedResult);
        return { isFinished };
    }
    resign() {
        if (this.pvpMatch) {
            void this.pvpService?.resignMatch(this.pvpMatch.id);
        }
    }
    formatStatus(rules, isFinished) {
        if (!this.pvpMatch) {
            return '';
        }
        const opponentName = this.playerColor === 'w' ? this.pvpMatch.black_username : this.pvpMatch.white_username;
        if (this.pvpMatch.status === 'FINISHED' || isFinished) {
            const winner = this.pvpMatch.winner_color;
            if (winner === 'DRAW') {
                return `PvP (${opponentName}) • Ничья`;
            }
            if (winner === this.playerColor) {
                return `PvP (${opponentName}) • Вы победили!`;
            }
            return `PvP (${opponentName}) • Вы проиграли`;
        }
        const isMyTurn = rules.getTurn() === this.playerColor;
        const checkSuffix = rules.isInCheck(rules.getTurn()) ? ' • ШАХ!' : '';
        return isMyTurn
            ? `PvP vs ${opponentName} • Ваш ход${checkSuffix}`
            : `PvP vs ${opponentName} • Ход соперника...`;
    }
}
//# sourceMappingURL=ChessPvpMatchRunner.js.map