export class ChessPuzzleApiClient {
    constructor(api) {
        this.api = api;
    }
    async fetchNextPuzzle(phase, excludeId = 0) {
        const url = `/api/chess/puzzles/next?phase=${encodeURIComponent(phase)}&exclude_id=${excludeId}`;
        const res = await this.api.get(url, true);
        if (res.ok && res.data) {
            return {
                ok: true,
                puzzle: res.data.puzzle ?? null,
                solvedCount: res.data.solved_count,
                ratings: res.data.ratings
            };
        }
        return { ok: false, puzzle: null, error: res.error };
    }
    async verifyMove(fen, phase, moves, playerStep) {
        const res = await this.api.post('/api/chess/puzzles/verify', { fen, phase, moves, player_step: playerStep }, true);
        if (res.ok && res.data) {
            return {
                ok: true,
                valid: Boolean(res.data.valid),
                solved: Boolean(res.data.solved),
                replyUci: res.data.reply_uci ?? ''
            };
        }
        return { ok: false, valid: false, solved: false, replyUci: '' };
    }
    async recordAttempt(puzzleId, solved) {
        const res = await this.api.post('/api/chess/puzzles/attempt', { puzzle_id: puzzleId, solved }, true);
        if (res.ok && res.data) {
            return {
                solvedCount: res.data.solved_count,
                puzzleElo: res.data.puzzle_elo,
                ratingDelta: res.data.rating_delta,
                ratings: res.data.ratings
            };
        }
        return {};
    }
}
//# sourceMappingURL=ChessPuzzleApiClient.js.map