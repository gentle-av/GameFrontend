export class StatsService {
    constructor(authService) {
        this.authService = authService;
    }
    async fetchAllStats() {
        const token = this.authService.getSessionId();
        if (!token) {
            return null;
        }
        try {
            const response = await fetch('/api/stats', {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data) {
                return payload.data;
            }
        }
        catch {
        }
        return null;
    }
    async fetchStats(gameId) {
        const token = this.authService.getSessionId();
        if (!token) {
            return null;
        }
        try {
            const response = await fetch(`/api/stats/${encodeURIComponent(gameId)}`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data) {
                return payload.data;
            }
        }
        catch {
        }
        return null;
    }
    async submitScore(submission) {
        const token = this.authService.getSessionId();
        if (!token) {
            return null;
        }
        try {
            const response = await fetch('/api/stats', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    game_id: submission.game_id,
                    score: submission.score,
                    level: submission.level ?? 1,
                    lines: submission.lines ?? 0
                })
            });
            const payload = (await response.json());
            if (response.ok && payload.success && payload.data) {
                return payload.data;
            }
        }
        catch {
        }
        return null;
    }
}
//# sourceMappingURL=StatsService.js.map