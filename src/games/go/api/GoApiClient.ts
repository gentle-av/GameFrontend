import { ApiClient } from '../../../core/http/ApiClient.js';
import { BoardSize, GoMoveRecord, StoneColor } from '../core/GoTypes.js';

export interface GoBotMoveResponse {
  ok: boolean;
  move?: string;
  error?: string;
}

export interface GoScoreResponse {
  ok: boolean;
  scoreText?: string;
  winner?: StoneColor | 'draw';
  margin?: number;
  error?: string;
}

export class GoApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async requestBotMove(
    boardSize: BoardSize,
    level: number,
    komi: number,
    botColor: StoneColor,
    history: GoMoveRecord[],
    signal?: AbortSignal
  ): Promise<GoBotMoveResponse> {
    const moves = history.map(m => ({ color: m.color, vertex: m.vertex }));
    const res = await this.api.post<{ move?: string }>(
      '/api/go/move',
      {
        board_size: boardSize,
        level,
        komi,
        bot_color: botColor,
        moves
      },
      true,
      signal
    );
    if (res.ok && res.data?.move) {
      return { ok: true, move: res.data.move };
    }
    return { ok: false, error: res.error ?? 'Ошибка расчёта хода GNU Go' };
  }

  public async requestFinalScore(
    boardSize: BoardSize,
    komi: number,
    history: GoMoveRecord[],
    signal?: AbortSignal
  ): Promise<GoScoreResponse> {
    const moves = history.map(m => ({ color: m.color, vertex: m.vertex }));
    const res = await this.api.post<{
      score_text?: string;
      winner?: StoneColor | 'draw';
      margin?: number;
    }>(
      '/api/go/score',
      {
        board_size: boardSize,
        komi,
        moves
      },
      true,
      signal
    );
    if (res.ok && res.data?.score_text) {
      return {
        ok: true,
        scoreText: res.data.score_text,
        winner: res.data.winner ?? 'draw',
        margin: res.data.margin ?? 0
      };
    }
    return { ok: false, error: res.error ?? 'Ошибка подсчёта очков' };
  }
}
