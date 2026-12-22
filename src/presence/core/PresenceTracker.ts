import { PresenceApiClient } from '../api/PresenceApiClient.js';
import { OnlineUser, PresenceState } from './PresenceTypes.js';

export class PresenceTracker {
  private presenceApi: PresenceApiClient;
  private activity: string = 'portal';
  private heartbeatTimer: number | null = null;
  private readonly heartbeatIntervalMs: number = 30000;
  private boundVisibilityHandler: () => void;
  private boundPageHideHandler: () => void;

  constructor(presenceApi: PresenceApiClient) {
    this.presenceApi = presenceApi;
    this.boundVisibilityHandler = () => this.onVisibilityChange();
    this.boundPageHideHandler = () => this.onPageHide();
  }

  public start(initialActivity: string = 'portal'): void {
    this.activity = initialActivity;
    document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    window.addEventListener('pagehide', this.boundPageHideHandler);
    this.sendStatus(document.visibilityState === 'visible' ? 'active' : 'hidden');
    this.startHeartbeat();
  }

  public stop(): void {
    document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    window.removeEventListener('pagehide', this.boundPageHideHandler);
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.presenceApi.sendOfflineBeacon(this.activity);
  }

  public setActivity(activity: string): void {
    if (this.activity === activity) {
      return;
    }
    this.activity = activity;
    const state: PresenceState =
      document.visibilityState === 'visible' ? 'active' : 'hidden';
    this.sendStatus(state);
  }

  public fetchOnlineUsers(): Promise<OnlineUser[]> {
    return this.presenceApi.fetchOnlineUsers();
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
    }
    this.heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      this.sendStatus('active');
    }, this.heartbeatIntervalMs);
  }

  private onVisibilityChange(): void {
    const state: PresenceState =
      document.visibilityState === 'visible' ? 'active' : 'hidden';
    this.sendStatus(state);
  }

  private onPageHide(): void {
    this.presenceApi.sendOfflineBeacon(this.activity);
  }

  private sendStatus(state: PresenceState): void {
    void this.presenceApi.updateStatus(state, this.activity);
  }
}
