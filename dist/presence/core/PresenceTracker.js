export class PresenceTracker {
    constructor(presenceApi) {
        this.activity = 'portal';
        this.heartbeatTimer = null;
        this.lastPingAt = 0;
        this.heartbeatIntervalMs = 30000;
        this.presenceApi = presenceApi;
        this.boundVisibilityHandler = () => this.onVisibilityChange();
        this.boundPageHideHandler = () => this.onPageHide();
    }
    start(initialActivity = 'portal') {
        this.activity = initialActivity;
        document.addEventListener('visibilitychange', this.boundVisibilityHandler);
        window.addEventListener('pagehide', this.boundPageHideHandler);
        this.sendStatus(document.visibilityState === 'visible' ? 'active' : 'hidden');
        this.startHeartbeat();
    }
    stop() {
        document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
        window.removeEventListener('pagehide', this.boundPageHideHandler);
        if (this.heartbeatTimer !== null) {
            window.clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        this.presenceApi.sendOfflineBeacon(this.activity);
    }
    setActivity(activity) {
        if (this.activity === activity) {
            return;
        }
        this.activity = activity;
        const state = document.visibilityState === 'visible' ? 'active' : 'hidden';
        this.sendStatus(state);
    }
    notifyApiActivity() {
        this.lastPingAt = Date.now();
    }
    fetchOnlineUsers() {
        return this.presenceApi.fetchOnlineUsers();
    }
    startHeartbeat() {
        if (this.heartbeatTimer !== null) {
            window.clearInterval(this.heartbeatTimer);
        }
        this.heartbeatTimer = window.setInterval(() => {
            if (document.visibilityState !== 'visible') {
                return;
            }
            if (Date.now() - this.lastPingAt < this.heartbeatIntervalMs - 2000) {
                return;
            }
            this.sendStatus('active');
        }, 10000);
    }
    onVisibilityChange() {
        const state = document.visibilityState === 'visible' ? 'active' : 'hidden';
        this.sendStatus(state);
    }
    onPageHide() {
        this.presenceApi.sendOfflineBeacon(this.activity);
    }
    sendStatus(state) {
        this.lastPingAt = Date.now();
        void this.presenceApi.updateStatus(state, this.activity);
    }
}
//# sourceMappingURL=PresenceTracker.js.map