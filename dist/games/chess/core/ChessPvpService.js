export class ChessPvpService {
    constructor(authService) {
        this.pollTimer = null;
        this.knownMoveCounts = new Map();
        this.knownMatchIds = new Set();
        this.hasInitialPoll = false;
        this.activeBoardMatchId = null;
        this.listeners = new Set();
        this.moveListeners = new Set();
        this.matchStartedListeners = new Set();
        this.isPolling = false;
        this.state = { incoming: [], active_matches: [], finished_matches: [] };
        this.notifiedFinishedIds = new Set();
        this.matchFinishedListeners = new Set();
        this.startedAtMs = 0;
        this.authService = authService;
    }
    onMatchFinished(listener) {
        this.matchFinishedListeners.add(listener);
        return () => this.matchFinishedListeners.delete(listener);
    }
    async poll() {
        if (this.isPolling) {
            return;
        }
        const headers = this.getHeaders(false);
        const currentUser = this.authService.getUser();
        if (!headers || !currentUser) {
            return;
        }
        this.isPolling = true;
        try {
            const resp = await fetch('/api/chess/pvp/state', {
                headers,
                cache: 'no-store'
            });
            if (!resp.ok) {
                return;
            }
            const json = await resp.json();
            if (!json.success || !json.data) {
                return;
            }
            const nextState = {
                incoming: json.data.incoming ?? [],
                active_matches: json.data.active_matches ?? [],
                finished_matches: json.data.finished_matches ?? []
            };
            const myUserId = Number(currentUser.userId);
            this.detectNewMatchesAndMoves(nextState.active_matches, myUserId);
            this.detectFinishedMatches(nextState.finished_matches, myUserId);
            this.hasInitialPoll = true;
            this.state = nextState;
            this.listeners.forEach(fn => fn(this.state));
        }
        catch {
        }
        finally {
            this.isPolling = false;
        }
    }
    detectFinishedMatches(finishedMatches, myUserId) {
        for (const match of finishedMatches) {
            if (this.notifiedFinishedIds.has(match.id)) {
                continue;
            }
            const wasActiveInSession = this.knownMatchIds.has(match.id) || this.activeBoardMatchId === match.id;
            const finishedTimeMs = this.parseServerTimestamp(match.updated_at);
            const isRecent = finishedTimeMs >= this.startedAtMs;
            this.notifiedFinishedIds.add(match.id);
            this.knownMoveCounts.delete(match.id);
            this.knownMatchIds.delete(match.id);
            if (this.hasInitialPoll || wasActiveInSession || isRecent) {
                this.matchFinishedListeners.forEach(fn => fn(match, myUserId));
            }
        }
    }
    parseServerTimestamp(raw) {
        if (!raw) {
            return 0;
        }
        const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
        const parsed = Date.parse(normalized);
        if (!Number.isNaN(parsed)) {
            return parsed;
        }
        const utcParsed = Date.parse(`${normalized}Z`);
        return Number.isNaN(utcParsed) ? Date.now() : utcParsed;
    }
    start(intervalMs = 2500) {
        this.startedAtMs = Date.now() - 10000;
        void this.poll();
        if (this.pollTimer !== null) {
            window.clearInterval(this.pollTimer);
        }
        this.pollTimer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                void this.poll();
            }
        }, intervalMs);
    }
    stop() {
        if (this.pollTimer !== null) {
            window.clearInterval(this.pollTimer);
            this.pollTimer = null;
        }
        this.state = { incoming: [], active_matches: [], finished_matches: [] };
        this.knownMoveCounts.clear();
        this.knownMatchIds.clear();
        this.notifiedFinishedIds.clear();
        this.hasInitialPoll = false;
    }
    setActiveBoardMatchId(matchId) {
        this.activeBoardMatchId = matchId;
        if (matchId !== null) {
            this.knownMatchIds.add(matchId);
        }
    }
    getState() {
        return this.state;
    }
    getMatchById(matchId) {
        return this.state.active_matches.find(m => m.id === matchId);
    }
    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.state);
        return () => this.listeners.delete(listener);
    }
    onOpponentMove(listener) {
        this.moveListeners.add(listener);
        return () => this.moveListeners.delete(listener);
    }
    onMatchStarted(listener) {
        this.matchStartedListeners.add(listener);
        return () => this.matchStartedListeners.delete(listener);
    }
    async sendChallenge(targetUserId, color = 'w') {
        const headers = this.getHeaders(true);
        if (!headers) {
            return { ok: false, error: 'Не авторизован' };
        }
        try {
            const resp = await fetch('/api/chess/pvp/challenge', {
                method: 'POST',
                headers,
                body: JSON.stringify({ target_user_id: targetUserId, color })
            });
            const json = await resp.json();
            if (resp.ok && json.success) {
                await this.poll();
                return { ok: true };
            }
            return { ok: false, error: json.error ?? 'Не удалось отправить вызов' };
        }
        catch {
            return { ok: false, error: 'Сервер недоступен' };
        }
    }
    async respondChallenge(challengeId, accept) {
        const headers = this.getHeaders(true);
        if (!headers) {
            return null;
        }
        try {
            const resp = await fetch('/api/chess/pvp/respond', {
                method: 'POST',
                headers,
                body: JSON.stringify({ challenge_id: challengeId, action: accept ? 'accept' : 'decline' })
            });
            const json = await resp.json();
            if (resp.ok && json.success && json.data?.match) {
                const created = json.data.match;
                this.knownMatchIds.add(created.id);
                await this.poll();
                return created;
            }
            await this.poll();
        }
        catch {
        }
        return null;
    }
    async submitMove(matchId, uci, san, uciMoves, sanMoves, finishedResult) {
        const headers = this.getHeaders(true);
        if (!headers) {
            return null;
        }
        const pliesCount = uciMoves.trim().split(/\s+/).filter(Boolean).length;
        const nextTurn = pliesCount % 2 === 1 ? 'b' : 'w';
        try {
            const resp = await fetch('/api/chess/pvp/move', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    match_id: matchId,
                    uci,
                    san,
                    uci_moves: uciMoves,
                    san_moves: sanMoves,
                    next_turn: nextTurn,
                    result: finishedResult ?? ''
                })
            });
            const json = await resp.json();
            if (resp.ok && json.success && json.data?.match) {
                const updated = json.data.match;
                const plies = updated.uci_moves.trim().split(/\s+/).filter(Boolean).length;
                this.knownMoveCounts.set(updated.id, plies);
                await this.poll();
                return updated;
            }
            await this.poll();
        }
        catch {
        }
        return null;
    }
    async resignMatch(matchId) {
        const headers = this.getHeaders(true);
        if (!headers) {
            return;
        }
        try {
            await fetch('/api/chess/pvp/resign', {
                method: 'POST',
                headers,
                body: JSON.stringify({ match_id: matchId })
            });
            await this.poll();
        }
        catch {
        }
    }
    detectNewMatchesAndMoves(matches, myUserId) {
        const activeIds = new Set();
        for (const match of matches) {
            activeIds.add(match.id);
            const isNewMatch = this.hasInitialPoll && !this.knownMatchIds.has(match.id);
            this.knownMatchIds.add(match.id);
            const plies = match.uci_moves.trim().split(/\s+/).filter(Boolean).length;
            const prevPlies = this.knownMoveCounts.get(match.id);
            this.knownMoveCounts.set(match.id, plies);
            if (isNewMatch && match.status === 'ACTIVE' && this.activeBoardMatchId !== match.id) {
                this.matchStartedListeners.forEach(fn => fn(match));
                continue;
            }
            const myColor = match.white_user_id === myUserId ? 'w' : 'b';
            const isMyTurn = match.turn === myColor && match.status === 'ACTIVE';
            if (prevPlies !== undefined && plies > prevPlies && isMyTurn) {
                if (this.activeBoardMatchId !== match.id) {
                    this.moveListeners.forEach(fn => fn(match));
                }
            }
        }
        for (const id of Array.from(this.knownMoveCounts.keys())) {
            if (!activeIds.has(id)) {
                this.knownMoveCounts.delete(id);
                this.knownMatchIds.delete(id);
            }
        }
    }
    getHeaders(withJson) {
        const token = this.authService.getSessionId();
        if (!token) {
            return null;
        }
        const headers = { Authorization: `Bearer ${token}` };
        if (withJson) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    }
}
//# sourceMappingURL=ChessPvpService.js.map