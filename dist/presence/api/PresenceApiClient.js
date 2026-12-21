export class PresenceApiClient {
    constructor(api) {
        this.api = api;
    }
    async fetchOnlineUsers() {
        const res = await this.api.get('/api/presence/online', true);
        return res.ok ? (res.data?.users ?? []) : [];
    }
    async updateStatus(state, activity) {
        await this.api.post('/api/presence', { state, activity }, true);
    }
    sendOfflineBeacon(activity) {
        const token = this.api.getToken();
        if (!token || !navigator.sendBeacon) {
            return;
        }
        const url = `/api/presence?token=${encodeURIComponent(token)}`;
        const blob = new Blob([JSON.stringify({ state: 'offline', activity })], { type: 'application/json' });
        navigator.sendBeacon(url, blob);
    }
}
//# sourceMappingURL=PresenceApiClient.js.map