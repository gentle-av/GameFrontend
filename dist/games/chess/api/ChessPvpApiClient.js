export class ChessPvpApiClient {
    constructor(api) {
        this.api = api;
    }
    fetchState() {
        return this.api.get('/api/chess/pvp/state', true);
    }
    sendChallenge(targetUserId, color) {
        return this.api.post('/api/chess/pvp/challenge', { target_user_id: targetUserId, color }, true);
    }
    respondChallenge(challengeId, accept) {
        return this.api.post('/api/chess/pvp/respond', { challenge_id: challengeId, action: accept ? 'accept' : 'decline' }, true);
    }
    submitMove(payload) {
        return this.api.post('/api/chess/pvp/move', payload, true);
    }
    resignMatch(matchId) {
        return this.api.post('/api/chess/pvp/resign', { match_id: matchId }, true);
    }
}
//# sourceMappingURL=ChessPvpApiClient.js.map