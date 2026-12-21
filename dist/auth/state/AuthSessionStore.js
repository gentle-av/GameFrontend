import { AuthApiClient } from '../api/AuthApiClient.js';
export class AuthSessionStore {
    constructor(api) {
        this.currentUser = null;
        this.listeners = new Set();
        this.api = api;
        this.authApi = new AuthApiClient(api);
    }
    getUser() {
        return this.currentUser;
    }
    getSessionId() {
        return this.api.getToken();
    }
    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.currentUser);
        return () => this.listeners.delete(listener);
    }
    async checkSession() {
        const sessionId = this.api.getToken();
        if (!sessionId) {
            this.setUser(null);
            return null;
        }
        const res = await this.authApi.checkStatus();
        if (res.ok && res.data?.user_id && res.data?.username) {
            const user = {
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
    async login(username, password) {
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
    async register(username, password) {
        const res = await this.authApi.register(username, password);
        if (res.ok) {
            return this.login(username, password);
        }
        return { ok: false, error: res.error ?? 'Ошибка регистрации' };
    }
    async logout() {
        if (this.api.getToken()) {
            await this.authApi.logout();
        }
        this.api.clearToken();
        this.setUser(null);
    }
    setUser(user) {
        this.currentUser = user;
        this.listeners.forEach(listener => listener(user));
    }
}
//# sourceMappingURL=AuthSessionStore.js.map