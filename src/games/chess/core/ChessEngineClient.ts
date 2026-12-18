import { PieceColor, SavedChessGame } from './Types.js';

export interface EngineMoveResponse {
  ok: boolean;
  move?: string;
  ponder?: string;
  engineTitle?: string;
  approxElo?: number;
  error?: string;
}

export interface SaveChessGameRequest {
  level: number;
  player_color: PieceColor;
  result: 'WIN' | 'LOSS' | 'DRAW';
  score: number;
  moves_count: number;
  uci_moves: string;
  san_moves: string;
}

interface ApiChessMovePayload {
  success: boolean;
  error?: string;
  data?: {
    move?: string;
    ponder?: string;
    engine_title?: string;
    approx_elo?: number;
  };
}

interface ApiChessGamesPayload {
  success: boolean;
  data?: {
    games?: SavedChessGame[];
  };
}

export class ChessEngineClient {
  private readonly storageKey = 'arcade_session_id';

  public async requestBestMove(
    level: number,
    moves: string[],
    signal?: AbortSignal
  ): Promise<EngineMoveResponse> {
    const token = localStorage.getItem(this.storageKey);
    if (!token) {
      return { ok: false, error: 'Требуется авторизация' };
    }
    try {
      const response = await fetch('/api/chess/move', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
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
          approxElo: payload.data.approx_elo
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

  public async saveGameRecord(record: SaveChessGameRequest): Promise<boolean> {
    const token = localStorage.getItem(this.storageKey);
    if (!token) {
      return false;
    }
    try {
      const response = await fetch('/api/chess/games', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(record)
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async fetchSavedGames(): Promise<SavedChessGame[]> {
    const token = localStorage.getItem(this.storageKey);
    if (!token) {
      return [];
    }
    try {
      const response = await fetch('/api/chess/games', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const payload = (await response.json()) as ApiChessGamesPayload;
      if (response.ok && payload.success && payload.data?.games) {
        return payload.data.games;
      }
    } catch {
    }
    return [];
  }
}
