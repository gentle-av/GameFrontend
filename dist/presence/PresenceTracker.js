export class PresenceTracker {
    constructor(tokenProvider) {
        this.activity = "portal";
        this.heartbeatTimer = null;
        this.lastPingAt = 0;
        this.heartbeatIntervalMs = 30000;
        this.tokenProvider = tokenProvider;
        this.boundVisibilityHandler = () => this.onVisibilityChange();
        this.boundPageHideHandler = () => this.onPageHide();
    }
    start(initialActivity = "portal") {
        this.activity = initialActivity;
        document.addEventListener("visibilitychange", this.boundVisibilityHandler);
        window.addEventListener("pagehide", this.boundPageHideHandler);
        this.sendStatus(document.visibilityState === "visible" ? "active" : "hidden");
        this.startHeartbeat();
    }
    stop() {
        document.removeEventListener("visibilitychange", this.boundVisibilityHandler);
        window.removeEventListener("pagehide", this.boundPageHideHandler);
        if (this.heartbeatTimer !== null) {
            window.clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        this.sendBeaconOffline();
    }
    setActivity(activity) {
        if (this.activity === activity) {
            return;
        }
        this.activity = activity;
        const state = document.visibilityState === "visible" ? "active" : "hidden";
        this.sendStatus(state);
    }
    notifyApiActivity() {
        this.lastPingAt = Date.now();
    }
    async fetchOnlineUsers() {
        const token = this.tokenProvider();
        if (!token) {
            return [];
        }
        const resp = await fetch("/api/presence/online", {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) {
            return [];
        }
        const json = await resp.json();
        return json?.data?.users ?? [];
    }
    startHeartbeat() {
        if (this.heartbeatTimer !== null) {
            window.clearInterval(this.heartbeatTimer);
        }
        this.heartbeatTimer = window.setInterval(() => {
            if (document.visibilityState !== "visible") {
                return;
            }
            if (Date.now() - this.lastPingAt < this.heartbeatIntervalMs - 2000) {
                return;
            }
            this.sendStatus("active");
        }, 10000);
    }
    onVisibilityChange() {
        const state = document.visibilityState === "visible" ? "active" : "hidden";
        this.sendStatus(state);
    }
    onPageHide() {
        this.sendBeaconOffline();
    }
    async sendStatus(state) {
        const token = this.tokenProvider();
        if (!token) {
            return;
        }
        this.lastPingAt = Date.now();
        try {
            await fetch("/api/presence", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ state, activity: this.activity }),
            });
        }
        catch {
        }
    }
    sendBeaconOffline() {
        const token = this.tokenProvider();
        if (!token || !navigator.sendBeacon) {
            return;
        }
        const url = `/api/presence?token=${encodeURIComponent(token)}`;
        const blob = new Blob([JSON.stringify({ state: "offline", activity: this.activity })], { type: "application/json" });
        navigator.sendBeacon(url, blob);
    }
}
//# sourceMappingURL=PresenceTracker.js.map