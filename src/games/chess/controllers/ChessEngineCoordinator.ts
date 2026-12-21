import { ChessEngineApiClient } from '../api/ChessEngineApiClient.js';

export class ChessEngineCoordinator {
  private client: ChessEngineApiClient;
  private abortController: AbortController | null = null;
  private generation: number = 0;
  private thinking: boolean = false;
  private onThinkingChange: (thinking: boolean) => void;

  constructor(client: ChessEngineApiClient, onThinkingChange: (thinking: boolean) => void) {
    this.client = client;
    this.onThinkingChange = onThinkingChange;
  }

  public isThinking(): boolean {
    return this.thinking;
  }

  public cancelPending(): void {
    this.generation += 1;
    this.abortController?.abort();
    this.abortController = new AbortController();
    this.setThinking(false);
  }

  public async requestMove(level: number, uciHistory: string[]): Promise<{
    cancelled: boolean;
    move?: string;
    error?: string;
  }> {
    this.cancelPending();
    const gen = this.generation;
    this.setThinking(true);
    const response = await this.client.requestBestMove(
      level,
      uciHistory,
      this.abortController?.signal
    );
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

  private setThinking(value: boolean): void {
    if (this.thinking !== value) {
      this.thinking = value;
      this.onThinkingChange(value);
    }
  }
}
