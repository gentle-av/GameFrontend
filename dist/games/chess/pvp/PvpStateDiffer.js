export class PvpStateDiffer {
    constructor() {
        this.knownMoveCounts = new Map();
        this.knownMatchIds = new Set();
        this.notifiedFinishedIds = new Set();
        this.hasInitialPoll = false;
        this.activeBoardMatchId = null;
        this.startedAtMs = 0;
    }
    markSessionStarted() {
        this.startedAtMs = Date.now() - 10000;
    }
    reset() {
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
    recordAcceptedMatch(matchId) {
        this.knownMatchIds.add(matchId);
    }
    recordSubmittedMove(matchId, pliesCount) {
        this.knownMoveCounts.set(matchId, pliesCount);
    }
    computeDiff(activeMatches, finishedMatches, myUserId) {
        const startedMatches = [];
        const opponentMovedMatches = [];
        const newlyFinished = [];
        const activeIds = new Set();
        for (const match of activeMatches) {
            activeIds.add(match.id);
            const isNewMatch = this.hasInitialPoll && !this.knownMatchIds.has(match.id);
            this.knownMatchIds.add(match.id);
            const plies = match.uci_moves.trim().split(/\s+/).filter(Boolean).length;
            const prevPlies = this.knownMoveCounts.get(match.id);
            this.knownMoveCounts.set(match.id, plies);
            if (isNewMatch && match.status === 'ACTIVE' && this.activeBoardMatchId !== match.id) {
                startedMatches.push(match);
                continue;
            }
            const myColor = match.white_user_id === myUserId ? 'w' : 'b';
            const isMyTurn = match.turn === myColor && match.status === 'ACTIVE';
            if (prevPlies !== undefined && plies > prevPlies && isMyTurn) {
                if (this.activeBoardMatchId !== match.id) {
                    opponentMovedMatches.push(match);
                }
            }
        }
        for (const id of Array.from(this.knownMoveCounts.keys())) {
            if (!activeIds.has(id)) {
                this.knownMoveCounts.delete(id);
                this.knownMatchIds.delete(id);
            }
        }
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
                newlyFinished.push(match);
            }
        }
        this.hasInitialPoll = true;
        return { startedMatches, opponentMovedMatches, finishedMatches: newlyFinished };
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
}
//# sourceMappingURL=PvpStateDiffer.js.map