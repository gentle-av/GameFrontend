export class ApiClient {
    constructor() {
        this.storageKey = 'arcade_session_id';
    }
    getToken() {
        return localStorage.getItem(this.storageKey);
    }
    setToken(token) {
        localStorage.setItem(this.storageKey, token);
    }
    clearToken() {
        localStorage.removeItem(this.storageKey);
    }
    async get(url, requireAuth = true, signal) {
        return this.request('GET', url, undefined, requireAuth, signal);
    }
    async post(url, body, requireAuth = true, signal) {
        return this.request('POST', url, body, requireAuth, signal);
    }
    async request(method, url, body, requireAuth = true, signal) {
        const headers = {};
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
            const payload = (await response.json());
            if (response.ok && payload.success) {
                return { ok: true, data: payload.data };
            }
            return { ok: false, error: payload.error ?? 'Ошибка запроса к серверу' };
        }
        catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                return { ok: false, error: 'ABORTED', aborted: true };
            }
            return { ok: false, error: 'Сервер недоступен' };
        }
    }
}
//# sourceMappingURL=ApiClient.js.map