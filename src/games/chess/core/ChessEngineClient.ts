import {
  ActiveChessSession,
  ChessDetailedStats,
  MoveQuality,
  PieceColor,
  SavedChessGame
} from './Types.js';

export interface EngineMoveResponse {
  ok: boolean;
  move?: string;
  ponder?: string;
  engineTitle?: string;
  approxElo?: number;
  evalCp?: number;
  error?: string;
}

export interface MoveEvaluateResponse {
  ok: boolean;
  evalBeforeCp?: number;
  evalAfterCp?: number;
  cpLoss?: number;
  points?: number;
  quality?: MoveQuality;
  bestMove?: string;
  error?: string;
}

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

interface ApiChessMovePayload {
  success: boolean;
  error?: string;
  data?: {
    move?: string;
    ponder?: string;
    engine_title?: string;
    approx_elo?: number;
    eval_cp?: number;
  };
}

interface ApiChessEvalPayload {
  success: boolean;
  error?: string;
  data?: {
    eval_before_cp?: number;
    eval_after_cp?: number;
    cp_loss?: number;
    points?: number;
    quality?: MoveQuality;
    best_move?: string;
  };
}

interface ApiChessGamesPayload {
  success: boolean;
  data?: {
    games?: SavedChessGame[];
    stats?: ChessDetailedStats;
  };
}

interface ApiSessionStartPayload {
  success: boolean;
  data?: {
    session_id?: number;
  };
}

interface ApiActiveSessionPayload {
  success: boolean;
  data?: {
    session?: ActiveChessSession | null;
  };
}

export class ChessEngineClient {
  private readonly storageKey = 'arcade_session_id';

  private getAuthHeaders(withJson: boolean = false): Record<string, string> | null {
    const token = localStorage.getItem(this.storageKey);
    if (!token) {
      return null;
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (withJson) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  public async requestBestMove(
    level: number,
    moves: string[],
    signal?: AbortSignal
  ): Promise<EngineMoveResponse> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return { ok: false, error: 'Требуется авторизация' };
    }
    try {
      const response = await fetch('/api/chess/move', {
        method: 'POST',
        headers,
        body: JSON.stringify({ level, moves }),
        signal
      });
      const payload = (await response.json()) as ApiChessMovePayload;
      if (response.ok && payload.success && payload.data?.move) {
        return {
          ok: true,
          move: payload.data.move,
          ponder: payload.data.ponder,
          engineTitle: payload.data.engine_title,
          approxElo: payload.data.approx_elo,
          evalCp: payload.data.eval_cp ?? 0
        };
      }
      return { ok: false, error: payload.error ?? 'Ошибка расчёта хода' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'Сервер шахмат недоступен' };
    }
  }

  public async evaluatePlayerMove(params: {
    level: number;
    sessionId: number;
    ply: number;
    movesBefore: string[];
    playerMove: string;
    signal?: AbortSignal;
  }): Promise<MoveEvaluateResponse> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return { ok: false, error: 'Требуется авторизация' };
    }
    try {
      const response = await fetch('/api/chess/evaluate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          level: params.level,
          session_id: params.sessionId,
          ply: params.ply,
          moves_before: params.movesBefore,
          player_move: params.playerMove
        }),
        signal: params.signal
      });
      const payload = (await response.json()) as ApiChessEvalPayload;
      if (response.ok && payload.success && payload.data) {
        return {
          ok: true,
          evalBeforeCp: payload.data.eval_before_cp ?? 0,
          evalAfterCp: payload.data.eval_after_cp ?? 0,
          cpLoss: payload.data.cp_loss ?? 0,
          points: payload.data.points ?? 0,
          quality: payload.data.quality ?? 'GOOD',
          bestMove: payload.data.best_move
        };
      }
      return { ok: false, error: payload.error ?? 'Ошибка оценки хода' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, error: 'ABORTED' };
      }
      return { ok: false, error: 'Сервер оценки недоступен' };
    }
  }

  public async startSession(level: number, playerColor: PieceColor): Promise<number> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return 0;
    }
    try {
      const response = await fetch('/api/chess/session/start', {
        method: 'POST',
        headers,
        body: JSON.stringify({ level, player_color: playerColor })
      });
      const payload = (await response.json()) as ApiSessionStartPayload;
      if (response.ok && payload.success && payload.data?.session_id) {
        return payload.data.session_id;
      }
    } catch {
    }
    return 0;
  }

  public async appendSessionMove(record: AppendChessMoveRequest): Promise<boolean> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return false;
    }
    try {
      const response = await fetch('/api/chess/session/move', {
        method: 'POST',
        headers,
        body: JSON.stringify(record)
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async fetchActiveSession(): Promise<ActiveChessSession | null> {
    const headers = this.getAuthHeaders(false);
    if (!headers) {
      return null;
    }
    try {
      const response = await fetch('/api/chess/active', {
        method: 'GET',
        headers
      });
      const payload = (await response.json()) as ApiActiveSessionPayload;
      if (response.ok && payload.success && payload.data?.session) {
        return payload.data.session;
      }
    } catch {
    }
    return null;
  }

  public async abandonSession(sessionId: number): Promise<boolean> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return false;
    }
    try {
      const response = await fetch('/api/chess/session/abandon', {
        method: 'POST',
        headers,
        body: JSON.stringify({ session_id: sessionId })
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async saveGameRecord(record: SaveChessGameRequest): Promise<boolean> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return false;
    }
    try {
      const response = await fetch('/api/chess/games', {
        method: 'POST',
        headers,
        body: JSON.stringify(record)
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async fetchHistoryAndStats(): Promise<{
    games: SavedChessGame[];
    stats: ChessDetailedStats | null;
  }> {
    const headers = this.getAuthHeaders(false);
    if (!headers) {
      return { games: [], stats: null };
    }
    try {
      const response = await fetch('/api/chess/games', {
        method: 'GET',
        headers
      });
      const payload = (await response.json()) as ApiChessGamesPayload;
      if (response.ok && payload.success && payload.data) {
        return {
          games: payload.data.games ?? [],
          stats: payload.data.stats ?? null
        };
      }
    } catch {
    }
    return { games: [], stats: null };
  }

  public async analyzePosition(
    moves: string[],
    multiPv: number = 3,
    signal?: AbortSignal
  ): Promise<{
    ok: boolean;
    lines: Array<{
      rank: number;
      scoreCp: number;
      mateIn: number;
      bestMove: string;
      pv: string[];
    }>;
    error?: string;
  }> {
    const headers = this.getAuthHeaders(true);
    if (!headers) {
      return { ok: false, lines: [], error: 'Требуется авторизация' };
    }
    try {
      const response = await fetch('/api/chess/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({ moves, multipv: multiPv, movetime_ms: 320 }),
        signal
      });
      const payload = (await response.json()) as {
        success: boolean;
        error?: string;
        data?: {
          lines?: Array<{
            rank?: number;
            score_cp?: number;
            mate_in?: number;
            best_move?: string;
            pv?: string[];
          }>;
        };
      };
      if (response.ok && payload.success && payload.data?.lines) {
        return {
          ok: true,
          lines: payload.data.lines.map((item, idx) => ({
            rank: item.rank ?? idx + 1,
            scoreCp: item.score_cp ?? 0,
            mateIn: item.mate_in ?? 0,
            bestMove: item.best_move ?? '',
            pv: item.pv ?? []
          }))
        };
      }
      return { ok: false, lines: [], error: payload.error ?? 'Ошибка анализа' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, lines: [], error: 'ABORTED' };
      }
      return { ok: false, lines: [], error: 'Сервер анализа недоступен' };
    }
  }
}
