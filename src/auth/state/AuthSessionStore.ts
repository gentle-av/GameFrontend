import { ApiClient } from '../../core/http/ApiClient.js';
import { AuthApiClient } from '../api/AuthApiClient.js';

export interface AuthUser {
  userId: string;
  username: string;
  sessionId: string;
}

export class AuthSessionStore {
  private api: ApiClient;
  private authApi: AuthApiClient;
  private currentUser: AuthUser | null = null;
  private listeners: Set<(user: AuthUser | null) => void> = new Set();

  constructor(api: ApiClient) {
    this.api = api;
    this.authApi = new AuthApiClient(api);
  }

  public getUser(): AuthUser | null {
    return this.currentUser;
  }

  public getSessionId(): string | null {
    return this.api.getToken();
  }

  public subscribe(listener: (user: AuthUser | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentUser);
    return () => this.listeners.delete(listener);
  }

  public async checkSession(): Promise<AuthUser | null> {
    const sessionId = this.api.getToken();
    if (!sessionId) {
      this.setUser(null);
      return null;
    }
    const res = await this.authApi.checkStatus();
    if (res.ok && res.data?.user_id && res.data?.username) {
      const user: AuthUser = {
        userId: res.data.user_id,
        username: res.data.username,
        sessionId
      };
      this.setUser(user);
      return user;
    }
    this.api.clearToken();
    this.setUser(null);
    return null;
  }

  public async login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    const res = await this.authApi.login(username, password);
    if (res.ok && res.data?.session_id && res.data?.user_id) {
      const sessionId = res.data.session_id;
      this.api.setToken(sessionId);
      this.setUser({
        userId: res.data.user_id,
        username: res.data.username ?? username,
        sessionId
      });
      return { ok: true };
    }
    return { ok: false, error: res.error ?? 'Ошибка входа' };
  }

  public async register(
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await this.authApi.register(username, password);
    if (res.ok) {
      return this.login(username, password);
    }
    return { ok: false, error: res.error ?? 'Ошибка регистрации' };
  }

  public async logout(): Promise<void> {
    if (this.api.getToken()) {
      await this.authApi.logout();
    }
    this.api.clearToken();
    this.setUser(null);
  }

  private setUser(user: AuthUser | null): void {
    this.currentUser = user;
    this.listeners.forEach(listener => listener(user));
  }
}
