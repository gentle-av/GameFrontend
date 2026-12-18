export interface EngineMoveResponse {
  ok: boolean;
  move?: string;
  ponder?: string;
  engineTitle?: string;
  approxElo?: number;
  error?: string;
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
}
