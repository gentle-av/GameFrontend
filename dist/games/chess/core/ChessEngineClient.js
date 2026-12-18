export class ChessEngineClient {
    constructor() {
        this.storageKey = 'arcade_session_id';
    }
    async requestBestMove(level, moves, signal) {
        const token = localStorage.getItem(this.storageKey);
        if (!token) {
            return { ok: false, error: 'Требуется авторизация' };
        }
        try {
            const response = await fetch('/api/chess/move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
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
                    approxElo: payload.data.approx_elo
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
}
//# sourceMappingURL=ChessEngineClient.js.map