export class ChessEngineClient {
    constructor() {
        this.storageKey = 'arcade_session_id';
    }
    getAuthHeaders(withJson = false) {
        const token = localStorage.getItem(this.storageKey);
        if (!token) {
            return null;
        }
        const headers = { Authorization: `Bearer ${token}` };
        if (withJson) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    }
    async requestBestMove(level, moves, signal) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return { ok: false, error: 'Требуется авторизация' };
        }
        try {
            const response = await fetch('/api/chess/move', {
                method: 'POST',
                headers,
                body: JSON.stringify({ level, moves }),
                signal
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.move) {
                return {
                    ok: true,
                    move: payload.data.move,
                    ponder: payload.data.ponder,
                    engineTitle: payload.data.engine_title,
                    approxElo: payload.data.approx_elo,
                    evalCp: payload.data.eval_cp ?? 0
                };
            }
            return { ok: false, error: payload.error ?? 'Ошибка расчёта хода' };
        }
        catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                return { ok: false, error: 'ABORTED' };
            }
            return { ok: false, error: 'Сервер шахмат недоступен' };
        }
    }
    async evaluatePlayerMove(params) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return { ok: false, error: 'Требуется авторизация' };
        }
        try {
            const response = await fetch('/api/chess/evaluate', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    level: params.level,
                    session_id: params.sessionId,
                    ply: params.ply,
                    moves_before: params.movesBefore,
                    player_move: params.playerMove
                }),
                signal: params.signal
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data) {
                return {
                    ok: true,
                    evalBeforeCp: payload.data.eval_before_cp ?? 0,
                    evalAfterCp: payload.data.eval_after_cp ?? 0,
                    cpLoss: payload.data.cp_loss ?? 0,
                    points: payload.data.points ?? 0,
                    quality: payload.data.quality ?? 'GOOD',
                    bestMove: payload.data.best_move
                };
            }
            return { ok: false, error: payload.error ?? 'Ошибка оценки хода' };
        }
        catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                return { ok: false, error: 'ABORTED' };
            }
            return { ok: false, error: 'Сервер оценки недоступен' };
        }
    }
    async startSession(level, playerColor) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return 0;
        }
        try {
            const response = await fetch('/api/chess/session/start', {
                method: 'POST',
                headers,
                body: JSON.stringify({ level, player_color: playerColor })
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.session_id) {
                return payload.data.session_id;
            }
        }
        catch {
        }
        return 0;
    }
    async appendSessionMove(record) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return false;
        }
        try {
            const response = await fetch('/api/chess/session/move', {
                method: 'POST',
                headers,
                body: JSON.stringify(record)
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
    async fetchActiveSession() {
        const headers = this.getAuthHeaders(false);
        if (!headers) {
            return null;
        }
        try {
            const response = await fetch('/api/chess/active', {
                method: 'GET',
                headers
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.session) {
                return payload.data.session;
            }
        }
        catch {
        }
        return null;
    }
    async abandonSession(sessionId) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return false;
        }
        try {
            const response = await fetch('/api/chess/session/abandon', {
                method: 'POST',
                headers,
                body: JSON.stringify({ session_id: sessionId })
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
    async saveGameRecord(record) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return false;
        }
        try {
            const response = await fetch('/api/chess/games', {
                method: 'POST',
                headers,
                body: JSON.stringify(record)
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
    async fetchHistoryAndStats() {
        const headers = this.getAuthHeaders(false);
        if (!headers) {
            return { games: [], stats: null };
        }
        try {
            const response = await fetch('/api/chess/games', {
                method: 'GET',
                headers
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data) {
                return {
                    games: payload.data.games ?? [],
                    stats: payload.data.stats ?? null
                };
            }
        }
        catch {
        }
        return { games: [], stats: null };
    }
    async analyzePosition(moves, multiPv = 3, signal) {
        const headers = this.getAuthHeaders(true);
        if (!headers) {
            return { ok: false, lines: [], error: 'Требуется авторизация' };
        }
        try {
            const response = await fetch('/api/chess/analyze', {
                method: 'POST',
                headers,
                body: JSON.stringify({ moves, multipv: multiPv, movetime_ms: 320 }),
                signal
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.lines) {
                return {
                    ok: true,
                    lines: payload.data.lines.map((item, idx) => ({
                        rank: item.rank ?? idx + 1,
                        scoreCp: item.score_cp ?? 0,
                        mateIn: item.mate_in ?? 0,
                        bestMove: item.best_move ?? '',
                        pv: item.pv ?? []
                    }))
                };
            }
            return { ok: false, lines: [], error: payload.error ?? 'Ошибка анализа' };
        }
        catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                return { ok: false, lines: [], error: 'ABORTED' };
            }
            return { ok: false, lines: [], error: 'Сервер анализа недоступен' };
        }
    }
}
//# sourceMappingURL=ChessEngineClient.js.map