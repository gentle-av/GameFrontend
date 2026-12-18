export interface AuthUser {
  userId: string;
  username: string;
  sessionId: string;
}

interface ApiAuthResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    session_id?: string;
    user_id?: string;
    username?: string;
  };
}

export class AuthService {
  private readonly storageKey = 'arcade_session_id';
  private currentUser: AuthUser | null = null;
  private listeners: Set<(user: AuthUser | null) => void> = new Set();

  public getUser(): AuthUser | null {
    return this.currentUser;
  }

  public getSessionId(): string | null {
    return localStorage.getItem(this.storageKey);
  }

  public subscribe(listener: (user: AuthUser | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentUser);
    return () => this.listeners.delete(listener);
  }

  public async checkSession(): Promise<AuthUser | null> {
    const sessionId = this.getSessionId();
    if (!sessionId) {
      this.setUser(null);
      return null;
    }
    try {
      const response = await fetch('/api/auth/status', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${sessionId}`
        }
      });
      const payload = (await response.json()) as ApiAuthResponse;
      if (response.ok && payload.success && payload.data?.user_id && payload.data?.username) {
        const user: AuthUser = {
          userId: payload.data.user_id,
          username: payload.data.username,
          sessionId
        };
        this.setUser(user);
        return user;
      }
    } catch {
    }
    localStorage.removeItem(this.storageKey);
    this.setUser(null);
    return null;
  }

  public async login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      });
      const payload = (await response.json()) as ApiAuthResponse;
      if (response.ok && payload.success && payload.data?.session_id && payload.data?.user_id) {
        const sessionId = payload.data.session_id;
        localStorage.setItem(this.storageKey, sessionId);
        this.setUser({
          userId: payload.data.user_id,
          username: payload.data.username ?? username,
          sessionId
        });
        return { ok: true };
      }
      return { ok: false, error: payload.error ?? 'Ошибка входа' };
    } catch {
      return { ok: false, error: 'Сервер недоступен' };
    }
  }

  public async register(
    username: string,
    password: string,
    email: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password, email })
      });
      const payload = (await response.json()) as ApiAuthResponse;
      if (response.ok && payload.success) {
        return this.login(username, password);
      }
      return { ok: false, error: payload.error ?? 'Ошибка регистрации' };
    } catch {
      return { ok: false, error: 'Сервер недоступен' };
    }
  }

  public async logout(): Promise<void> {
    const sessionId = this.getSessionId();
    if (sessionId) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionId}`
          }
        });
      } catch {
      }
    }
    localStorage.removeItem(this.storageKey);
    this.setUser(null);
  }

  private setUser(user: AuthUser | null): void {
    this.currentUser = user;
    this.listeners.forEach(listener => listener(user));
  }
}
