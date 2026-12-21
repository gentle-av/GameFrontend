export class StatsApiClient {
    constructor(api) {
        this.api = api;
    }
    async fetchAllStats() {
        const res = await this.api.get('/api/stats', true);
        return res.ok ? (res.data ?? null) : null;
    }
    async fetchStats(gameId) {
        const res = await this.api.get(`/api/stats/${encodeURIComponent(gameId)}`, true);
        return res.ok ? (res.data ?? null) : null;
    }
    async submitScore(submission) {
        const res = await this.api.post('/api/stats', {
            game_id: submission.game_id,
            score: submission.score,
            level: submission.level ?? 1,
            lines: submission.lines ?? 0
        }, true);
        return res.ok ? (res.data ?? null) : null;
    }
}
//# sourceMappingURL=StatsApiClient.js.map