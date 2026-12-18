export class AuthService {
    constructor() {
        this.storageKey = 'arcade_session_id';
        this.currentUser = null;
        this.listeners = new Set();
    }
    getUser() {
        return this.currentUser;
    }
    getSessionId() {
        return localStorage.getItem(this.storageKey);
    }
    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.currentUser);
        return () => this.listeners.delete(listener);
    }
    async checkSession() {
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
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data?.user_id && payload.data?.username) {
                const user = {
                    userId: payload.data.user_id,
                    username: payload.data.username,
                    sessionId
                };
                this.setUser(user);
                return user;
            }
        }
        catch {
        }
        localStorage.removeItem(this.storageKey);
        this.setUser(null);
        return null;
    }
    async login(username, password) {
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });
            const payload = (await response.json());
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
        }
        catch {
            return { ok: false, error: 'Сервер недоступен' };
        }
    }
    async register(username, password) {
        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });
            const payload = (await response.json());
            if (response.ok && payload.success) {
                return this.login(username, password);
            }
            return { ok: false, error: payload.error ?? 'Ошибка регистрации' };
        }
        catch {
            return { ok: false, error: 'Сервер недоступен' };
        }
    }
    async logout() {
        const sessionId = this.getSessionId();
        if (sessionId) {
            try {
                await fetch('/api/auth/logout', {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${sessionId}`
                    }
                });
            }
            catch {
            }
        }
        localStorage.removeItem(this.storageKey);
        this.setUser(null);
    }
    setUser(user) {
        this.currentUser = user;
        this.listeners.forEach(listener => listener(user));
    }
}
//# sourceMappingURL=AuthService.js.map