export class ChessMoveScorer {
    constructor(client, onUpdated) {
        this.evalByPly = new Map();
        this.totalScore = 0;
        this.lastDelta = null;
        this.generation = 0;
        this.batchRunning = false;
        this.client = client;
        this.onUpdated = onUpdated;
    }
    reset() {
        this.generation += 1;
        this.batchRunning = false;
        this.evalByPly.clear();
        this.totalScore = 0;
        this.lastDelta = null;
    }
    restore(initialScore, entries) {
        this.generation += 1;
        this.batchRunning = false;
        this.evalByPly.clear();
        entries.forEach(item => this.evalByPly.set(item.ply, item));
        this.totalScore = Math.max(0, initialScore);
        this.lastDelta = entries.length > 0 ? entries[entries.length - 1].points : null;
    }
    truncateAfterPly(targetPly) {
        this.generation += 1;
        this.batchRunning = false;
        for (const ply of Array.from(this.evalByPly.keys())) {
            if (ply > targetPly) {
                this.evalByPly.delete(ply);
            }
        }
        let sum = 0;
        let last;
        const sortedPlies = Array.from(this.evalByPly.keys()).sort((a, b) => a - b);
        for (const ply of sortedPlies) {
            const entry = this.evalByPly.get(ply);
            if (entry) {
                sum += entry.points;
                last = entry;
            }
        }
        this.totalScore = Math.max(0, sum);
        this.lastDelta = last ? last.points : null;
        this.onUpdated();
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
            cp_loss: res.cpLoss ?? 0,
            best_move: res.bestMove
        };
        this.evalByPly.set(params.ply, entry);
        this.totalScore = Math.max(0, this.totalScore + points);
        this.lastDelta = points;
        this.onUpdated();
    }
    async evaluateAllPlies(uciMoves, level, isStillActive, onProgress) {
        if (this.batchRunning || uciMoves.length === 0) {
            return;
        }
        const gen = this.generation;
        this.batchRunning = true;
        try {
            for (let i = 0; i < uciMoves.length; i++) {
                if (gen !== this.generation || !isStillActive()) {
                    return;
                }
                const ply = i + 1;
                if (this.evalByPly.has(ply)) {
                    continue;
                }
                const res = await this.client.evaluatePlayerMove({
                    level,
                    sessionId: 0,
                    ply,
                    movesBefore: uciMoves.slice(0, i),
                    playerMove: uciMoves[i]
                });
                if (gen !== this.generation || !isStillActive()) {
                    return;
                }
                if (res.ok && res.quality) {
                    this.evalByPly.set(ply, {
                        ply,
                        quality: res.quality,
                        points: res.points ?? 0,
                        cp_loss: res.cpLoss ?? 0,
                        best_move: res.bestMove
                    });
                    onProgress?.();
                }
            }
        }
        finally {
            if (gen === this.generation) {
                this.batchRunning = false;
            }
        }
    }
}
//# sourceMappingURL=ChessMoveScorer.js.map