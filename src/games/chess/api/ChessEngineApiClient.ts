import { ApiClient } from '../../../core/http/ApiClient.js';
import { MoveQuality } from '../core/Types.js';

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

export interface AnalyzedLineRaw {
  rank: number;
  scoreCp: number;
  mateIn: number;
  bestMove: string;
  pv: string[];
}

export class ChessEngineApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async requestBestMove(
    level: number,
    moves: string[],
    signal?: AbortSignal
  ): Promise<EngineMoveResponse> {
    const res = await this.api.post<{
      move?: string;
      ponder?: string;
      engine_title?: string;
      approx_elo?: number;
      eval_cp?: number;
    }>('/api/chess/move', { level, moves }, true, signal);
    if (res.ok && res.data?.move) {
      return {
        ok: true,
        move: res.data.move,
        ponder: res.data.ponder,
        engineTitle: res.data.engine_title,
        approxElo: res.data.approx_elo,
        evalCp: res.data.eval_cp ?? 0
      };
    }
    return { ok: false, error: res.error ?? 'Ошибка расчёта хода' };
  }

  public async evaluatePlayerMove(params: {
    level: number;
    sessionId: number;
    ply: number;
    movesBefore: string[];
    playerMove: string;
    signal?: AbortSignal;
  }): Promise<MoveEvaluateResponse> {
    const res = await this.api.post<{
      eval_before_cp?: number;
      eval_after_cp?: number;
      cp_loss?: number;
      points?: number;
      quality?: MoveQuality;
      best_move?: string;
    }>(
      '/api/chess/evaluate',
      {
        level: params.level,
        session_id: params.sessionId,
        ply: params.ply,
        moves_before: params.movesBefore,
        player_move: params.playerMove
      },
      true,
      params.signal
    );
    if (res.ok && res.data) {
      return {
        ok: true,
        evalBeforeCp: res.data.eval_before_cp ?? 0,
        evalAfterCp: res.data.eval_after_cp ?? 0,
        cpLoss: res.data.cp_loss ?? 0,
        points: res.data.points ?? 0,
        quality: res.data.quality ?? 'GOOD',
        bestMove: res.data.best_move
      };
    }
    return { ok: false, error: res.error ?? 'Ошибка оценки хода' };
  }

  public async analyzePosition(
    moves: string[],
    multiPv: number = 3,
    signal?: AbortSignal
  ): Promise<{ ok: boolean; lines: AnalyzedLineRaw[]; error?: string }> {
    const res = await this.api.post<{
      lines?: Array<{
        rank?: number;
        score_cp?: number;
        mate_in?: number;
        best_move?: string;
        pv?: string[];
      }>;
    }>('/api/chess/analyze', { moves, multipv: multiPv, movetime_ms: 320 }, true, signal);
    if (res.ok && res.data?.lines) {
      return {
        ok: true,
        lines: res.data.lines.map((item, idx) => ({
          rank: item.rank ?? idx + 1,
          scoreCp: item.score_cp ?? 0,
          mateIn: item.mate_in ?? 0,
          bestMove: item.best_move ?? '',
          pv: item.pv ?? []
        }))
      };
    }
    return { ok: false, lines: [], error: res.error ?? 'Ошибка анализа' };
  }
}
