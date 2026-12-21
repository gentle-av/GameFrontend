export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export interface RequestResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  aborted?: boolean;
}

export class ApiClient {
  private readonly storageKey = 'arcade_session_id';

  public getToken(): string | null {
    return localStorage.getItem(this.storageKey);
  }

  public setToken(token: string): void {
    localStorage.setItem(this.storageKey, token);
  }

  public clearToken(): void {
    localStorage.removeItem(this.storageKey);
  }

  public async get<T>(
    url: string,
    requireAuth: boolean = true,
    signal?: AbortSignal
  ): Promise<RequestResult<T>> {
    return this.request<T>('GET', url, undefined, requireAuth, signal);
  }

  public async post<T>(
    url: string,
    body?: unknown,
    requireAuth: boolean = true,
    signal?: AbortSignal
  ): Promise<RequestResult<T>> {
    return this.request<T>('POST', url, body, requireAuth, signal);
  }

  private async request<T>(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    requireAuth: boolean = true,
    signal?: AbortSignal
  ): Promise<RequestResult<T>> {
    const headers: Record<string, string> = {};
    if (requireAuth) {
      const token = this.getToken();
      if (!token) {
        return { ok: false, error: 'Требуется авторизация' };
      }
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal
      });
      const payload = (await response.json()) as ApiResponse<T>;
      if (response.ok && payload.success) {
        return { ok: true, data: payload.data };
      }
      return { ok: false, error: payload.error ?? 'Ошибка запроса к серверу' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED', aborted: true };
      }
      return { ok: false, error: 'Сервер недоступен' };
    }
  }
}
