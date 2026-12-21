export class ChessSessionApiClient {
    constructor(api) {
        this.api = api;
    }
    async startSession(level, playerColor) {
        const res = await this.api.post('/api/chess/session/start', { level, player_color: playerColor }, true);
        return res.ok && res.data?.session_id ? res.data.session_id : 0;
    }
    async appendSessionMove(record) {
        const res = await this.api.post('/api/chess/session/move', record, true);
        return res.ok;
    }
    async fetchActiveSession() {
        const res = await this.api.get('/api/chess/active', true);
        return res.ok && res.data?.session ? res.data.session : null;
    }
    async abandonSession(sessionId) {
        const res = await this.api.post('/api/chess/session/abandon', { session_id: sessionId }, true);
        return res.ok;
    }
    async saveGameRecord(record) {
        const res = await this.api.post('/api/chess/games', record, true);
        return res.ok;
    }
    async fetchHistoryAndStats() {
        const res = await this.api.get('/api/chess/games', true);
        if (res.ok && res.data) {
            return {
                games: res.data.games ?? [],
                stats: res.data.stats ?? null
            };
        }
        return { games: [], stats: null };
    }
}
//# sourceMappingURL=ChessSessionApiClient.js.map