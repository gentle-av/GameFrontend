import { ApiClient } from '../../../core/http/ApiClient.js';
import {
  ActiveChessSession,
  ChessDetailedStats,
  PieceColor,
  SavedChessGame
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

export class ChessSessionApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async startSession(level: number, playerColor: PieceColor): Promise<number> {
    const res = await this.api.post<{ session_id?: number }>(
      '/api/chess/session/start',
      { level, player_color: playerColor },
      true
    );
    return res.ok && res.data?.session_id ? res.data.session_id : 0;
  }

  public async appendSessionMove(record: AppendChessMoveRequest): Promise<boolean> {
    const res = await this.api.post('/api/chess/session/move', record, true);
    return res.ok;
  }

  public async fetchActiveSession(): Promise<ActiveChessSession | null> {
    const res = await this.api.get<{ session?: ActiveChessSession | null }>(
      '/api/chess/active',
      true
    );
    return res.ok && res.data?.session ? res.data.session : null;
  }

  public async abandonSession(sessionId: number): Promise<boolean> {
    const res = await this.api.post(
      '/api/chess/session/abandon',
      { session_id: sessionId },
      true
    );
    return res.ok;
  }

  public async saveGameRecord(record: SaveChessGameRequest): Promise<boolean> {
    const res = await this.api.post('/api/chess/games', record, true);
    return res.ok;
  }

  public async fetchHistoryAndStats(): Promise<{
    games: SavedChessGame[];
    stats: ChessDetailedStats | null;
  }> {
    const res = await this.api.get<{
      games?: SavedChessGame[];
      stats?: ChessDetailedStats;
    }>('/api/chess/games', true);
    if (res.ok && res.data) {
      return {
        games: res.data.games ?? [],
        stats: res.data.stats ?? null
      };
    }
    return { games: [], stats: null };
  }
}
