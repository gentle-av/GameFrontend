export class AuthApiClient {
    constructor(api) {
        this.api = api;
    }
    checkStatus() {
        return this.api.get('/api/auth/status', true);
    }
    login(username, password) {
        return this.api.post('/api/auth/login', { username, password }, false);
    }
    register(username, password) {
        return this.api.post('/api/auth/register', { username, password }, false);
    }
    logout() {
        return this.api.post('/api/auth/logout', undefined, true);
    }
}
//# sourceMappingURL=AuthApiClient.js.map