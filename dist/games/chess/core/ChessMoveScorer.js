export class ChessMoveScorer {
    constructor(client, onUpdated) {
        this.evalByPly = new Map();
        this.totalScore = 0;
        this.lastDelta = null;
        this.generation = 0;
        this.client = client;
        this.onUpdated = onUpdated;
    }
    reset() {
        this.generation += 1;
        this.evalByPly.clear();
        this.totalScore = 0;
        this.lastDelta = null;
    }
    restore(initialScore, entries) {
        this.generation += 1;
        this.evalByPly.clear();
        entries.forEach(item => this.evalByPly.set(item.ply, item));
        this.totalScore = Math.max(0, initialScore);
        this.lastDelta = entries.length > 0 ? entries[entries.length - 1].points : null;
    }
    getScore() {
        return this.totalScore;
    }
    getLastDelta() {
        return this.lastDelta;
    }
    getEvalForPly(ply) {
        return this.evalByPly.get(ply);
    }
    async evaluateMoveAsync(params) {
        const gen = this.generation;
        const res = await this.client.evaluatePlayerMove({
            level: params.level,
            sessionId: params.getSessionId(),
            ply: params.ply,
            movesBefore: params.movesBefore,
            playerMove: params.playerMove
        });
        if (gen !== this.generation || !res.ok || !res.quality) {
            return;
        }
        const points = res.points ?? 0;
        const entry = {
            ply: params.ply,
            quality: res.quality,
            points,
            cp_loss: res.cpLoss ?? 0
        };
        this.evalByPly.set(params.ply, entry);
        this.totalScore = Math.max(0, this.totalScore + points);
        this.lastDelta = points;
        this.onUpdated();
    }
}
//# sourceMappingURL=ChessMoveScorer.js.map