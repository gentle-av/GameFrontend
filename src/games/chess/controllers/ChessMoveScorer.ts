import { ChessEngineApiClient } from '../api/ChessEngineApiClient.js';
import { MoveEvalEntry } from '../core/Types.js';

export class ChessMoveScorer {
  private client: ChessEngineApiClient;
  private evalByPly: Map<number, MoveEvalEntry> = new Map();
  private totalScore: number = 0;
  private lastDelta: number | null = null;
  private generation: number = 0;
  private batchRunning: boolean = false;
  private onUpdated: () => void;

  constructor(client: ChessEngineApiClient, onUpdated: () => void) {
    this.client = client;
    this.onUpdated = onUpdated;
  }

  public reset(): void {
    this.generation += 1;
    this.batchRunning = false;
    this.evalByPly.clear();
    this.totalScore = 0;
    this.lastDelta = null;
  }

  public restore(initialScore: number, entries: MoveEvalEntry[]): void {
    this.generation += 1;
    this.batchRunning = false;
    this.evalByPly.clear();
    entries.forEach(item => this.evalByPly.set(item.ply, item));
    this.totalScore = Math.max(0, initialScore);
    this.lastDelta = entries.length > 0 ? entries[entries.length - 1].points : null;
  }

  public truncateAfterPly(targetPly: number): void {
    this.generation += 1;
    this.batchRunning = false;
    for (const ply of Array.from(this.evalByPly.keys())) {
      if (ply > targetPly) {
        this.evalByPly.delete(ply);
      }
    }
    let sum = 0;
    let last: MoveEvalEntry | undefined;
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
      cp_loss: res.cpLoss ?? 0,
      best_move: res.bestMove
    };
    this.evalByPly.set(params.ply, entry);
    this.totalScore = Math.max(0, this.totalScore + points);
    this.lastDelta = points;
    this.onUpdated();
  }

  public async evaluateAllPlies(
    uciMoves: string[],
    level: number,
    isStillActive: () => boolean,
    onProgress?: () => void
  ): Promise<void> {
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
    } finally {
      if (gen === this.generation) {
        this.batchRunning = false;
      }
    }
  }
}
