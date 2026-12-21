export class ChessEngineApiClient {
    constructor(api) {
        this.api = api;
    }
    async requestBestMove(level, moves, signal) {
        const res = await this.api.post('/api/chess/move', { level, moves }, true, signal);
        if (res.ok && res.data?.move) {
            return {
                ok: true,
                move: res.data.move,
                ponder: res.data.ponder,
                engineTitle: res.data.engine_title,
                approxElo: res.data.approx_elo,
                evalCp: res.data.eval_cp ?? 0
            };
        }
        return { ok: false, error: res.error ?? 'Ошибка расчёта хода' };
    }
    async evaluatePlayerMove(params) {
        const res = await this.api.post('/api/chess/evaluate', {
            level: params.level,
            session_id: params.sessionId,
            ply: params.ply,
            moves_before: params.movesBefore,
            player_move: params.playerMove
        }, true, params.signal);
        if (res.ok && res.data) {
            return {
                ok: true,
                evalBeforeCp: res.data.eval_before_cp ?? 0,
                evalAfterCp: res.data.eval_after_cp ?? 0,
                cpLoss: res.data.cp_loss ?? 0,
                points: res.data.points ?? 0,
                quality: res.data.quality ?? 'GOOD',
                bestMove: res.data.best_move
            };
        }
        return { ok: false, error: res.error ?? 'Ошибка оценки хода' };
    }
    async analyzePosition(moves, multiPv = 3, signal) {
        const res = await this.api.post('/api/chess/analyze', { moves, multipv: multiPv, movetime_ms: 320 }, true, signal);
        if (res.ok && res.data?.lines) {
            return {
                ok: true,
                lines: res.data.lines.map((item, idx) => ({
                    rank: item.rank ?? idx + 1,
                    scoreCp: item.score_cp ?? 0,
                    mateIn: item.mate_in ?? 0,
                    bestMove: item.best_move ?? '',
                    pv: item.pv ?? []
                }))
            };
        }
        return { ok: false, lines: [], error: res.error ?? 'Ошибка анализа' };
    }
}
//# sourceMappingURL=ChessEngineApiClient.js.map