export class GoSessionApiClient {
    constructor(api) {
        this.api = api;
    }
    async startSession(params) {
        const res = await this.api.post('/api/go/session/start', params, true);
        return res.ok && res.data?.session_id ? res.data.session_id : 0;
    }
    async logMove(params) {
        if (params.session_id <= 0) {
            return false;
        }
        const res = await this.api.post('/api/go/session/move', params, true);
        return res.ok;
    }
    async finishSession(params) {
        if (params.session_id <= 0) {
            return false;
        }
        const res = await this.api.post('/api/go/session/finish', params, true);
        return res.ok;
    }
    async fetchHistory() {
        const res = await this.api.get('/api/go/history', true);
        return res.ok && res.data?.games ? res.data.games : [];
    }
    async fetchSessionDetail(sessionId) {
        const res = await this.api.get(`/api/go/session?id=${sessionId}`, true);
        return res.ok && res.data?.session ? res.data.session : null;
    }
}
//# sourceMappingURL=GoSessionApiClient.js.map