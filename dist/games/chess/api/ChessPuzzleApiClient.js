export class ChessPuzzleApiClient {
    constructor(api) {
        this.api = api;
    }
    async generateFromHistory() {
        const res = await this.api.post('/api/chess/puzzles/generate', {}, true);
        if (res.ok && res.data) {
            return {
                ok: true,
                created: res.data.created ?? 0,
                scannedGames: res.data.scanned_games ?? 0,
                summary: res.data.summary,
                ratings: res.data.ratings
            };
        }
        return { ok: false, created: 0, scannedGames: 0, error: res.error };
    }
    async fetchNextPuzzle(phase, excludeId = 0) {
        const url = `/api/chess/puzzles/next?phase=${encodeURIComponent(phase)}&exclude_id=${excludeId}`;
        const res = await this.api.get(url, true);
        if (res.ok && res.data) {
            return {
                ok: true,
                puzzle: res.data.puzzle ?? null,
                summary: res.data.summary,
                ratings: res.data.ratings
            };
        }
        return { ok: false, puzzle: null, error: res.error };
    }
    async recordAttempt(puzzleId, solved) {
        const res = await this.api.post('/api/chess/puzzles/attempt', { puzzle_id: puzzleId, solved }, true);
        if (res.ok && res.data) {
            return {
                summary: res.data.summary,
                puzzleElo: res.data.puzzle_elo,
                ratingDelta: res.data.rating_delta,
                ratings: res.data.ratings
            };
        }
        return {};
    }
}
//# sourceMappingURL=ChessPuzzleApiClient.js.map