export class GoApiClient {
    constructor(api) {
        this.api = api;
    }
    async requestBotMove(boardSize, level, komi, botColor, history, signal) {
        const moves = history.map(m => ({ color: m.color, vertex: m.vertex }));
        const res = await this.api.post('/api/go/move', {
            board_size: boardSize,
            level,
            komi,
            bot_color: botColor,
            moves
        }, true, signal);
        if (res.ok && res.data?.move) {
            return { ok: true, move: res.data.move };
        }
        return { ok: false, error: res.error ?? 'Ошибка расчёта хода GNU Go' };
    }
    async requestFinalScore(boardSize, komi, history, signal) {
        const moves = history.map(m => ({ color: m.color, vertex: m.vertex }));
        const res = await this.api.post('/api/go/score', {
            board_size: boardSize,
            komi,
            moves
        }, true, signal);
        if (res.ok && res.data?.score_text) {
            return {
                ok: true,
                scoreText: res.data.score_text,
                winner: res.data.winner ?? 'draw',
                margin: res.data.margin ?? 0
            };
        }
        return { ok: false, error: res.error ?? 'Ошибка подсчёта очков' };
    }
}
//# sourceMappingURL=GoApiClient.js.map