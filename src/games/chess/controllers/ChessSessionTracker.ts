import { ChessSessionApiClient } from '../api/ChessSessionApiClient.js';
import { ChessRules } from '../core/ChessRules.js';
import { PieceColor } from '../core/Types.js';

export class ChessSessionTracker {
  private client: ChessSessionApiClient;
  private sessionId: number = 0;
  private turnStartMs: number = 0;
  private hintUsedForTurn: boolean = false;
  private level: number = 1;
  private playerColor: PieceColor = 'w';
  private startPromise: Promise<number> | null = null;

  constructor(client: ChessSessionApiClient) {
    this.client = client;
  }

  public getSessionId(): number {
    return this.sessionId;
  }

  public attachExistingSession(sessionId: number, level: number, playerColor: PieceColor): void {
    this.sessionId = sessionId;
    this.level = level;
    this.playerColor = playerColor;
    this.startPromise = null;
    this.hintUsedForTurn = false;
    this.turnStartMs = performance.now();
  }

  public detach(): void {
    this.sessionId = 0;
    this.startPromise = null;
    this.hintUsedForTurn = false;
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
    this.turnStartMs = performance.now();
    if (abandonPrevious && prevId > 0) {
      await this.client.abandonSession(prevId);
    }
    this.startPromise = this.client.startSession(level, playerColor);
    const createdId = await this.startPromise;
    if (this.level === level && this.playerColor === playerColor) {
      this.sessionId = createdId;
    }
  }

  public markTurnStart(): void {
    this.turnStartMs = performance.now();
    this.hintUsedForTurn = false;
  }

  public markHintUsed(): void {
    this.hintUsedForTurn = true;
  }

  public async recordMove(rules: ChessRules, isAnalysis: boolean): Promise<void> {
    const uciList = rules.getUciHistory();
    const sanList = rules.getSanHistory();
    if (uciList.length === 0) {
      return;
    }
    if (this.sessionId <= 0 && this.startPromise) {
      this.sessionId = await this.startPromise;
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
  ): Promise<void> {
    if (this.sessionId <= 0 && this.startPromise) {
      this.sessionId = await this.startPromise;
    }
    const sid = this.sessionId;
    this.sessionId = 0;
    await this.client.saveGameRecord({
      session_id: sid,
      level: this.level,
      player_color: this.playerColor,
      result,
      score,
      moves_count: movesCount,
      uci_moves: uciMoves,
      san_moves: sanMoves
    });
  }
}
