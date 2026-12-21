import { ApiClient } from '../../core/http/ApiClient.js';
import { OnlineUser, PresenceState } from '../core/PresenceTypes.js';

export class PresenceApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async fetchOnlineUsers(): Promise<OnlineUser[]> {
    const res = await this.api.get<{ users?: OnlineUser[] }>('/api/presence/online', true);
    return res.ok ? (res.data?.users ?? []) : [];
  }

  public async updateStatus(state: PresenceState, activity: string): Promise<void> {
    await this.api.post('/api/presence', { state, activity }, true);
  }

  public sendOfflineBeacon(activity: string): void {
    const token = this.api.getToken();
    if (!token || !navigator.sendBeacon) {
      return;
    }
    const url = `/api/presence?token=${encodeURIComponent(token)}`;
    const blob = new Blob(
      [JSON.stringify({ state: 'offline', activity })],
      { type: 'application/json' }
    );
    navigator.sendBeacon(url, blob);
  }
}
