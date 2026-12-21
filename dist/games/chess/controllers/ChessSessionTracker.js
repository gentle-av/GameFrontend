export class ChessSessionTracker {
    constructor(client, onRatingsUpdated) {
        this.sessionId = 0;
        this.turnStartMs = 0;
        this.hintUsedForTurn = false;
        this.level = 1;
        this.playerColor = 'w';
        this.startPromise = null;
        this.client = client;
        this.onRatingsUpdated = onRatingsUpdated;
    }
    getSessionId() {
        return this.sessionId;
    }
    attachExistingSession(sessionId, level, playerColor) {
        this.sessionId = sessionId;
        this.level = level;
        this.playerColor = playerColor;
        this.startPromise = null;
        this.hintUsedForTurn = false;
        this.turnStartMs = performance.now();
    }
    detach() {
        this.sessionId = 0;
        this.startPromise = null;
        this.hintUsedForTurn = false;
    }
    async beginNewSession(level, playerColor, abandonPrevious) {
        const prevId = this.sessionId;
        this.sessionId = 0;
        this.level = level;
        this.playerColor = playerColor;
        this.hintUsedForTurn = false;
        this.turnStartMs = performance.now();
        if (abandonPrevious && prevId > 0) {
            await this.client.abandonSession(prevId);
        }
        this.startPromise = this.client.startSession(level, playerColor);
        const started = await this.startPromise;
        if (started.ratings) {
            this.onRatingsUpdated?.(started.ratings);
        }
        if (this.level === level && this.playerColor === playerColor) {
            this.sessionId = started.sessionId;
        }
    }
    markTurnStart() {
        this.turnStartMs = performance.now();
        this.hintUsedForTurn = false;
    }
    markHintUsed() {
        this.hintUsedForTurn = true;
    }
    async recordMove(rules, isAnalysis) {
        const uciList = rules.getUciHistory();
        const sanList = rules.getSanHistory();
        if (uciList.length === 0) {
            return;
        }
        if (this.sessionId <= 0 && this.startPromise) {
            const started = await this.startPromise;
            this.sessionId = started.sessionId;
        }
        if (this.sessionId <= 0) {
            return;
        }
        const now = performance.now();
        const thinkMs = this.turnStartMs > 0 ? Math.round(now - this.turnStartMs) : 0;
        const ply = uciList.length;
        const side = ply % 2 === 1 ? 'w' : 'b';
        const hintUsed = !isAnalysis && side === this.playerColor && this.hintUsedForTurn;
        this.turnStartMs = now;
        this.hintUsedForTurn = false;
        await this.client.appendSessionMove({
            session_id: this.sessionId,
            ply,
            side,
            uci: uciList[ply - 1],
            san: sanList[ply - 1] ?? uciList[ply - 1],
            think_time_ms: thinkMs,
            is_analysis: isAnalysis,
            hint_used: hintUsed,
            uci_moves: uciList.join(' '),
            san_moves: sanList.join(' '),
            moves_count: Math.ceil(ply / 2)
        });
    }
    async completeSession(result, score, movesCount, uciMoves, sanMoves) {
        if (this.sessionId <= 0 && this.startPromise) {
            const started = await this.startPromise;
            this.sessionId = started.sessionId;
        }
        const sid = this.sessionId;
        this.sessionId = 0;
        const saved = await this.client.saveGameRecord({
            session_id: sid,
            level: this.level,
            player_color: this.playerColor,
            result,
            score,
            moves_count: movesCount,
            uci_moves: uciMoves,
            san_moves: sanMoves
        });
        if (saved.ratings) {
            this.onRatingsUpdated?.(saved.ratings, saved.ratingDelta);
        }
        return { ratingDelta: saved.ratingDelta, ratings: saved.ratings };
    }
}
//# sourceMappingURL=ChessSessionTracker.js.map