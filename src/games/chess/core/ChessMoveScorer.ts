import { ChessEngineClient } from './ChessEngineClient.js';
import { MoveEvalEntry } from './Types.js';

export class ChessMoveScorer {
  private client: ChessEngineClient;
  private evalByPly: Map<number, MoveEvalEntry> = new Map();
  private totalScore: number = 0;
  private lastDelta: number | null = null;
  private generation: number = 0;
  private onUpdated: () => void;

  constructor(client: ChessEngineClient, onUpdated: () => void) {
    this.client = client;
    this.onUpdated = onUpdated;
  }

  public reset(): void {
    this.generation += 1;
    this.evalByPly.clear();
    this.totalScore = 0;
    this.lastDelta = null;
  }

  public restore(initialScore: number, entries: MoveEvalEntry[]): void {
    this.generation += 1;
    this.evalByPly.clear();
    entries.forEach(item => this.evalByPly.set(item.ply, item));
    this.totalScore = Math.max(0, initialScore);
    this.lastDelta = entries.length > 0 ? entries[entries.length - 1].points : null;
  }

  public getScore(): number {
    return this.totalScore;
  }

  public getLastDelta(): number | null {
    return this.lastDelta;
  }

  public getEvalForPly(ply: number): MoveEvalEntry | undefined {
    return this.evalByPly.get(ply);
  }

  public async evaluateMoveAsync(params: {
    level: number;
    getSessionId: () => number;
    ply: number;
    movesBefore: string[];
    playerMove: string;
  }): Promise<void> {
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
    const entry: MoveEvalEntry = {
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
