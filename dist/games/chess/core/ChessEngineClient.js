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
    async saveGameRecord(record) {
        const token = localStorage.getItem(this.storageKey);
        if (!token) {
            return false;
        }
        try {
            const response = await fetch('/api/chess/games', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(record)
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
    async fetchSavedGames() {
        const token = localStorage.getItem(this.storageKey);
        if (!token) {
            return [];
        }
        try {
            const response = await fetch('/api/chess/games', {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.games) {
                return payload.data.games;
            }
        }
        catch {
        }
        return [];
    }
}
//# sourceMappingURL=ChessEngineClient.js.map