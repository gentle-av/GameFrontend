export class ChessSessionApiClient {
    constructor(api) {
        this.api = api;
    }
    async startSession(level, playerColor) {
        const res = await this.api.post('/api/chess/session/start', { level, player_color: playerColor }, true);
        return {
            sessionId: res.ok && res.data?.session_id ? res.data.session_id : 0,
            ratings: res.data?.ratings
        };
    }
    async appendSessionMove(record) {
        const res = await this.api.post('/api/chess/session/move', record, true);
        return res.ok;
    }
    async undoSessionMoves(record) {
        const res = await this.api.post('/api/chess/session/undo', record, true);
        return res.ok;
    }
    async logSessionHint(record) {
        const res = await this.api.post('/api/chess/session/hint', record, true);
        if (res.ok && res.data) {
            return {
                allowed: res.data.allowed ?? true,
                hintsUsed: res.data.hints_used ?? 0,
                hintsRemaining: res.data.hints_remaining ?? record.max_hints
            };
        }
        return { allowed: true, hintsUsed: 0, hintsRemaining: record.max_hints };
    }
    async fetchActiveSession() {
        const res = await this.api.get('/api/chess/active', true);
        return {
            session: res.ok && res.data?.session ? res.data.session : null,
            ratings: res.data?.ratings
        };
    }
    async abandonSession(sessionId) {
        const res = await this.api.post('/api/chess/session/abandon', { session_id: sessionId }, true);
        return res.ok;
    }
    async saveGameRecord(record) {
        const res = await this.api.post('/api/chess/games', record, true);
        if (res.ok && res.data) {
            return {
                ok: true,
                botElo: res.data.bot_elo,
                ratingDelta: res.data.rating_delta,
                ratings: res.data.ratings
            };
        }
        return { ok: false };
    }
    async fetchHistoryAndStats() {
        const res = await this.api.get('/api/chess/games', true);
        if (res.ok && res.data) {
            return {
                games: res.data.games ?? [],
                stats: res.data.stats ?? null,
                ratings: res.data.ratings
            };
        }
        return { games: [], stats: null };
    }
}
//# sourceMappingURL=ChessSessionApiClient.js.map