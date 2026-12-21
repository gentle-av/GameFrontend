export class ChessEngineCoordinator {
    constructor(client, onThinkingChange) {
        this.abortController = null;
        this.generation = 0;
        this.thinking = false;
        this.client = client;
        this.onThinkingChange = onThinkingChange;
    }
    isThinking() {
        return this.thinking;
    }
    cancelPending() {
        this.generation += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.setThinking(false);
    }
    async requestMove(level, uciHistory) {
        this.cancelPending();
        const gen = this.generation;
        this.setThinking(true);
        const response = await this.client.requestBestMove(level, uciHistory, this.abortController?.signal);
        if (gen !== this.generation) {
            return { cancelled: true };
        }
        this.setThinking(false);
        if (!response.ok || !response.move) {
            return {
                cancelled: response.error === 'ABORTED',
                error: response.error ?? 'нет ответа'
            };
        }
        return { cancelled: false, move: response.move };
    }
    setThinking(value) {
        if (this.thinking !== value) {
            this.thinking = value;
            this.onThinkingChange(value);
        }
    }
}
//# sourceMappingURL=ChessEngineCoordinator.js.map