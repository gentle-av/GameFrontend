import { OnlineUser, PresenceState } from "./PresenceTypes";

export class PresenceTracker {
  private tokenProvider: () => string | null;
  private activity: string = "portal";
  private heartbeatTimer: number | null = null;
  private lastPingAt: number = 0;
  private readonly heartbeatIntervalMs: number = 30000;
  private boundVisibilityHandler: () => void;
  private boundPageHideHandler: () => void;

  constructor(tokenProvider: () => string | null) {
    this.tokenProvider = tokenProvider;
    this.boundVisibilityHandler = () => this.onVisibilityChange();
    this.boundPageHideHandler = () => this.onPageHide();
  }

  public start(initialActivity: string = "portal"): void {
    this.activity = initialActivity;
    document.addEventListener("visibilitychange", this.boundVisibilityHandler);
    window.addEventListener("pagehide", this.boundPageHideHandler);
    this.sendStatus(document.visibilityState === "visible" ? "active" : "hidden");
    this.startHeartbeat();
  }

  public stop(): void {
    document.removeEventListener("visibilitychange", this.boundVisibilityHandler);
    window.removeEventListener("pagehide", this.boundPageHideHandler);
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.sendBeaconOffline();
  }

  public setActivity(activity: string): void {
    if (this.activity === activity) {
      return;
    }
    this.activity = activity;
    const state: PresenceState =
      document.visibilityState === "visible" ? "active" : "hidden";
    this.sendStatus(state);
  }

  public notifyApiActivity(): void {
    this.lastPingAt = Date.now();
  }

  public async fetchOnlineUsers(): Promise<OnlineUser[]> {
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

  private startHeartbeat(): void {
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

  private onVisibilityChange(): void {
    const state: PresenceState =
      document.visibilityState === "visible" ? "active" : "hidden";
    this.sendStatus(state);
  }

  private onPageHide(): void {
    this.sendBeaconOffline();
  }

  private async sendStatus(state: PresenceState): Promise<void> {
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
    } catch {
    }
  }

  private sendBeaconOffline(): void {
    const token = this.tokenProvider();
    if (!token || !navigator.sendBeacon) {
      return;
    }
    const url = `/api/presence?token=${encodeURIComponent(token)}`;
    const blob = new Blob(
      [JSON.stringify({ state: "offline", activity: this.activity })],
      { type: "application/json" }
    );
    navigator.sendBeacon(url, blob);
  }
}
