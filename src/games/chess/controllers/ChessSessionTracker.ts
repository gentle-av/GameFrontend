import { ChessSessionApiClient } from '../api/ChessSessionApiClient.js';
import { ChessRules } from '../core/ChessRules.js';
import { PieceColor, UserChessRatings } from '../core/Types.js';
export const MAX_HINTS_PER_GAME = 3;
export const MAX_UNDOS_PER_GAME = 3;

export class ChessSessionTracker {
  private client: ChessSessionApiClient;
  private sessionId: number = 0;
  private turnStartMs: number = 0;
  private hintUsedForTurn: boolean = false;
  private hintsUsedTotal: number = 0;
  private undosUsedTotal: number = 0;
  private level: number = 1;
  private playerColor: PieceColor = 'w';
  private startPromise: Promise<{ sessionId: number; ratings?: UserChessRatings }> | null = null;
  private onRatingsUpdated?: (ratings: UserChessRatings, delta?: number) => void;

  constructor(
    client: ChessSessionApiClient,
    onRatingsUpdated?: (ratings: UserChessRatings, delta?: number) => void
  ) {
    this.client = client;
    this.onRatingsUpdated = onRatingsUpdated;
  }

  public getSessionId(): number {
    return this.sessionId;
  }

  public getHintsUsed(): number {
    return this.hintsUsedTotal;
  }

  public getHintsRemaining(): number {
    return Math.max(0, MAX_HINTS_PER_GAME - this.hintsUsedTotal);
  }

  public hasHintsRemaining(): boolean {
    return this.hintsUsedTotal < MAX_HINTS_PER_GAME;
  }

  public getUndosUsed(): number {
    return this.undosUsedTotal;
  }

  public getUndosRemaining(): number {
    return Math.max(0, MAX_UNDOS_PER_GAME - this.undosUsedTotal);
  }

  public hasUndosRemaining(): boolean {
    return this.undosUsedTotal < MAX_UNDOS_PER_GAME;
  }

  public attachExistingSession(
    sessionId: number,
    level: number,
    playerColor: PieceColor,
    hintsUsed: number = 0
  ): void {
    this.sessionId = sessionId;
    this.level = level;
    this.playerColor = playerColor;
    this.startPromise = null;
    this.hintUsedForTurn = false;
    this.hintsUsedTotal = Math.max(0, hintsUsed);
    this.undosUsedTotal = 0;
    this.turnStartMs = performance.now();
  }

  public detach(): void {
    this.sessionId = 0;
    this.startPromise = null;
    this.hintUsedForTurn = false;
    this.hintsUsedTotal = 0;
    this.undosUsedTotal = 0;
  }

  public async beginNewSession(
    level: number,
    playerColor: PieceColor,
    abandonPrevious: boolean
  ): Promise<void> {
    const prevId = this.sessionId;
    this.sessionId = 0;
    this.level = level;
    this.playerColor = playerColor;
    this.hintUsedForTurn = false;
    this.hintsUsedTotal = 0;
    this.undosUsedTotal = 0;
    this.turnStartMs = performance.now();
    if (abandonPrevious && prevId > 0) {
      await this.client.abandonSession(prevId);
    }
    this.startPromise = this.client.startSession(level, playerColor);
    const started = await this.startPromise;
    if (started.ratings) {
      this.onRatingsUpdated?.(started.ratings);
    }
    if (this.level === level && this.playerColor === playerColor) {
      this.sessionId = started.sessionId;
    }
  }

  public markTurnStart(): void {
    this.turnStartMs = performance.now();
    this.hintUsedForTurn = false;
  }

  public async logHint(ply: number, side: PieceColor, advice: string): Promise<boolean> {
    if (this.hintsUsedTotal >= MAX_HINTS_PER_GAME) {
      return false;
    }
    if (this.sessionId <= 0 && this.startPromise) {
      const started = await this.startPromise;
      this.sessionId = started.sessionId;
    }
    this.hintUsedForTurn = true;
    if (this.sessionId <= 0) {
      this.hintsUsedTotal += 1;
      return true;
    }
    const res = await this.client.logSessionHint({
      session_id: this.sessionId,
      ply,
      side,
      advice,
      max_hints: MAX_HINTS_PER_GAME
    });
    this.hintsUsedTotal = res.allowed ? res.hintsUsed : MAX_HINTS_PER_GAME;
    return res.allowed;
  }

  public async undoToRulesState(rules: ChessRules): Promise<boolean> {
    if (this.undosUsedTotal >= MAX_UNDOS_PER_GAME) {
      return false;
    }
    this.turnStartMs = performance.now();
    this.hintUsedForTurn = false;
    this.undosUsedTotal += 1;
    if (this.sessionId <= 0 && this.startPromise) {
      const started = await this.startPromise;
      this.sessionId = started.sessionId;
    }
    if (this.sessionId <= 0) {
      return true;
    }
    const uciList = rules.getUciHistory();
    const sanList = rules.getSanHistory();
    const ply = uciList.length;
    await this.client.undoSessionMoves({
      session_id: this.sessionId,
      target_ply: ply,
      uci_moves: uciList.join(' '),
      san_moves: sanList.join(' '),
      moves_count: Math.ceil(ply / 2)
    });
    return true;
  }

  public async recordMove(rules: ChessRules, isAnalysis: boolean): Promise<void> {
    const uciList = rules.getUciHistory();
    const sanList = rules.getSanHistory();
    if (uciList.length === 0) {
      return;
    }
    if (this.sessionId <= 0 && this.startPromise) {
      const started = await this.startPromise;
      this.sessionId = started.sessionId;
    }
    if (this.sessionId <= 0) {
      return;
    }
    const now = performance.now();
    const thinkMs = this.turnStartMs > 0 ? Math.round(now - this.turnStartMs) : 0;
    const ply = uciList.length;
    const side: PieceColor = ply % 2 === 1 ? 'w' : 'b';
    const hintUsed = !isAnalysis && side === this.playerColor && this.hintUsedForTurn;
    this.turnStartMs = now;
    this.hintUsedForTurn = false;
    await this.client.appendSessionMove({
      session_id: this.sessionId,
      ply,
      side,
      uci: uciList[ply - 1],
      san: sanList[ply - 1] ?? uciList[ply - 1],
      think_time_ms: thinkMs,
      is_analysis: isAnalysis,
      hint_used: hintUsed,
      uci_moves: uciList.join(' '),
      san_moves: sanList.join(' '),
      moves_count: Math.ceil(ply / 2)
    });
  }

  public async completeSession(
    result: 'WIN' | 'LOSS' | 'DRAW',
    score: number,
    movesCount: number,
    uciMoves: string,
    sanMoves: string
  ): Promise<{ ratingDelta?: number; ratings?: UserChessRatings }> {
    if (this.sessionId <= 0 && this.startPromise) {
      const started = await this.startPromise;
      this.sessionId = started.sessionId;
    }
    const sid = this.sessionId;
    this.sessionId = 0;
    const saved = await this.client.saveGameRecord({
      session_id: sid,
      level: this.level,
      player_color: this.playerColor,
      result,
      score,
      moves_count: movesCount,
      uci_moves: uciMoves,
      san_moves: sanMoves
    });
    if (saved.ratings) {
      this.onRatingsUpdated?.(saved.ratings, saved.ratingDelta);
    }
    return { ratingDelta: saved.ratingDelta, ratings: saved.ratings };
  }
}
