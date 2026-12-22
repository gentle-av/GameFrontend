import { ApiClient } from '../../../core/http/ApiClient.js';
import {
  ActiveChessSession,
  ChessDetailedStats,
  PieceColor,
  SavedChessGame,
  UserChessRatings
} from '../core/Types.js';

export interface SaveChessGameRequest {
  session_id?: number;
  level: number;
  player_color: PieceColor;
  result: 'WIN' | 'LOSS' | 'DRAW';
  score: number;
  moves_count: number;
  uci_moves: string;
  san_moves: string;
}

export interface AppendChessMoveRequest {
  session_id: number;
  ply: number;
  side: PieceColor;
  uci: string;
  san: string;
  think_time_ms: number;
  is_analysis: boolean;
  hint_used: boolean;
  uci_moves: string;
  san_moves: string;
  moves_count: number;
}

export interface UndoChessMovesRequest {
  session_id: number;
  target_ply: number;
  uci_moves: string;
  san_moves: string;
  moves_count: number;
}

export interface LogChessHintRequest {
  session_id: number;
  ply: number;
  side: PieceColor;
  advice: string;
  max_hints: number;
}

export class ChessSessionApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async startSession(
    level: number,
    playerColor: PieceColor
  ): Promise<{ sessionId: number; ratings?: UserChessRatings }> {
    const res = await this.api.post<{ session_id?: number; ratings?: UserChessRatings }>(
      '/api/chess/session/start',
      { level, player_color: playerColor },
      true
    );
    return {
      sessionId: res.ok && res.data?.session_id ? res.data.session_id : 0,
      ratings: res.data?.ratings
    };
  }

  public async appendSessionMove(record: AppendChessMoveRequest): Promise<boolean> {
    const res = await this.api.post('/api/chess/session/move', record, true);
    return res.ok;
  }

  public async undoSessionMoves(record: UndoChessMovesRequest): Promise<boolean> {
    const res = await this.api.post('/api/chess/session/undo', record, true);
    return res.ok;
  }

  public async logSessionHint(record: LogChessHintRequest): Promise<{
    allowed: boolean;
    hintsUsed: number;
    hintsRemaining: number;
  }> {
    const res = await this.api.post<{
      allowed?: boolean;
      hints_used?: number;
      hints_remaining?: number;
    }>('/api/chess/session/hint', record, true);
    if (res.ok && res.data) {
      return {
        allowed: res.data.allowed ?? true,
        hintsUsed: res.data.hints_used ?? 0,
        hintsRemaining: res.data.hints_remaining ?? record.max_hints
      };
    }
    return { allowed: true, hintsUsed: 0, hintsRemaining: record.max_hints };
  }

  public async fetchActiveSession(): Promise<{
    session: ActiveChessSession | null;
    ratings?: UserChessRatings;
  }> {
    const res = await this.api.get<{
      session?: ActiveChessSession | null;
      ratings?: UserChessRatings;
    }>('/api/chess/active', true);
    return {
      session: res.ok && res.data?.session ? res.data.session : null,
      ratings: res.data?.ratings
    };
  }

  public async abandonSession(sessionId: number): Promise<boolean> {
    const res = await this.api.post(
      '/api/chess/session/abandon',
      { session_id: sessionId },
      true
    );
    return res.ok;
  }

  public async saveGameRecord(record: SaveChessGameRequest): Promise<{
    ok: boolean;
    botElo?: number;
    ratingDelta?: number;
    ratings?: UserChessRatings;
  }> {
    const res = await this.api.post<{
      bot_elo?: number;
      rating_delta?: number;
      ratings?: UserChessRatings;
    }>('/api/chess/games', record, true);
    if (res.ok && res.data) {
      return {
        ok: true,
        botElo: res.data.bot_elo,
        ratingDelta: res.data.rating_delta,
        ratings: res.data.ratings
      };
    }
    return { ok: false };
  }

  public async fetchHistoryAndStats(): Promise<{
    games: SavedChessGame[];
    stats: ChessDetailedStats | null;
    ratings?: UserChessRatings;
  }> {
    const res = await this.api.get<{
      games?: SavedChessGame[];
      stats?: ChessDetailedStats;
      ratings?: UserChessRatings;
    }>('/api/chess/games', true);
    if (res.ok && res.data) {
      return {
        games: res.data.games ?? [],
        stats: res.data.stats ?? null,
        ratings: res.data.ratings
      };
    }
    return { games: [], stats: null };
  }
}
