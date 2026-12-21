import { ApiClient } from '../../../core/http/ApiClient.js';
import { ChessPvpApiClient } from '../api/ChessPvpApiClient.js';
import { PvpStateDiffer } from './PvpStateDiffer.js';
export class ChessPvpService {
    constructor(authStore, api = new ApiClient()) {
        this.differ = new PvpStateDiffer();
        this.pollTimer = null;
        this.listeners = new Set();
        this.moveListeners = new Set();
        this.matchStartedListeners = new Set();
        this.matchFinishedListeners = new Set();
        this.isPolling = false;
        this.state = { incoming: [], active_matches: [], finished_matches: [] };
        this.authStore = authStore;
        this.pvpApi = new ChessPvpApiClient(api);
    }
    onMatchFinished(listener) {
        this.matchFinishedListeners.add(listener);
        return () => this.matchFinishedListeners.delete(listener);
    }
    async poll() {
        if (this.isPolling) {
            return;
        }
        const currentUser = this.authStore.getUser();
        if (!currentUser) {
            return;
        }
        this.isPolling = true;
        try {
            const res = await this.pvpApi.fetchState();
            if (!res.ok || !res.data) {
                return;
            }
            const nextState = {
                incoming: res.data.incoming ?? [],
                active_matches: res.data.active_matches ?? [],
                finished_matches: res.data.finished_matches ?? [],
                ratings: res.data.ratings ?? this.state.ratings
            };
            const myUserId = Number(currentUser.userId);
            const events = this.differ.computeDiff(nextState.active_matches, nextState.finished_matches, myUserId);
            events.startedMatches.forEach(m => this.matchStartedListeners.forEach(fn => fn(m)));
            events.opponentMovedMatches.forEach(m => this.moveListeners.forEach(fn => fn(m)));
            events.finishedMatches.forEach(m => this.matchFinishedListeners.forEach(fn => fn(m, myUserId)));
            this.state = nextState;
            this.listeners.forEach(fn => fn(this.state));
        }
        finally {
            this.isPolling = false;
        }
    }
    start(intervalMs = 2500) {
        this.differ.markSessionStarted();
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
        this.differ.reset();
    }
    setActiveBoardMatchId(matchId) {
        this.differ.setActiveBoardMatchId(matchId);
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
        const res = await this.pvpApi.sendChallenge(targetUserId, color);
        if (res.ok) {
            await this.poll();
            return { ok: true };
        }
        return { ok: false, error: res.error ?? 'Не удалось отправить вызов' };
    }
    async respondChallenge(challengeId, accept) {
        const res = await this.pvpApi.respondChallenge(challengeId, accept);
        if (res.ok && res.data?.match) {
            const created = res.data.match;
            this.differ.recordAcceptedMatch(created.id);
            await this.poll();
            return created;
        }
        await this.poll();
        return null;
    }
    async submitMove(matchId, uci, san, uciMoves, sanMoves, finishedResult) {
        const pliesCount = uciMoves.trim().split(/\s+/).filter(Boolean).length;
        const nextTurn = pliesCount % 2 === 1 ? 'b' : 'w';
        const res = await this.pvpApi.submitMove({
            match_id: matchId,
            uci,
            san,
            uci_moves: uciMoves,
            san_moves: sanMoves,
            next_turn: nextTurn,
            result: finishedResult ?? ''
        });
        if (res.ok && res.data?.match) {
            const updated = res.data.match;
            const plies = updated.uci_moves.trim().split(/\s+/).filter(Boolean).length;
            this.differ.recordSubmittedMove(updated.id, plies);
            await this.poll();
            return updated;
        }
        await this.poll();
        return null;
    }
    async resignMatch(matchId) {
        await this.pvpApi.resignMatch(matchId);
        await this.poll();
    }
}
//# sourceMappingURL=ChessPvpService.js.map