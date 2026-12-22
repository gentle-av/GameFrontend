import { ApiClient } from '../../../core/http/ApiClient.js';
import { ChessPuzzleItem, PuzzlePhase, UserChessRatings } from '../core/Types.js';

export class ChessPuzzleApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async fetchNextPuzzle(
    phase: PuzzlePhase,
    excludeId: number = 0
  ): Promise<{
    ok: boolean;
    puzzle: ChessPuzzleItem | null;
    solvedCount?: number;
    ratings?: UserChessRatings;
    error?: string;
  }> {
    const url = `/api/chess/puzzles/next?phase=${encodeURIComponent(phase)}&exclude_id=${excludeId}`;
    const res = await this.api.get<{
      puzzle?: ChessPuzzleItem | null;
      solved_count?: number;
      ratings?: UserChessRatings;
    }>(url, true);
    if (res.ok && res.data) {
      return {
        ok: true,
        puzzle: res.data.puzzle ?? null,
        solvedCount: res.data.solved_count,
        ratings: res.data.ratings
      };
    }
    return { ok: false, puzzle: null, error: res.error };
  }

  public async verifyMove(
    fen: string,
    phase: Exclude<PuzzlePhase, 'ALL'>,
    moves: string[],
    playerStep: number
  ): Promise<{
    ok: boolean;
    valid: boolean;
    solved: boolean;
    replyUci: string;
  }> {
    const res = await this.api.post<{
      valid?: boolean;
      solved?: boolean;
      reply_uci?: string;
    }>(
      '/api/chess/puzzles/verify',
      { fen, phase, moves, player_step: playerStep },
      true
    );
    if (res.ok && res.data) {
      return {
        ok: true,
        valid: Boolean(res.data.valid),
        solved: Boolean(res.data.solved),
        replyUci: res.data.reply_uci ?? ''
      };
    }
    return { ok: false, valid: false, solved: false, replyUci: '' };
  }

  public async recordAttempt(
    puzzleId: number,
    solved: boolean
  ): Promise<{
    solvedCount?: number;
    puzzleElo?: number;
    ratingDelta?: number;
    ratings?: UserChessRatings;
  }> {
    const res = await this.api.post<{
      solved_count?: number;
      puzzle_elo?: number;
      rating_delta?: number;
      ratings?: UserChessRatings;
    }>('/api/chess/puzzles/attempt', { puzzle_id: puzzleId, solved }, true);
    if (res.ok && res.data) {
      return {
        solvedCount: res.data.solved_count,
        puzzleElo: res.data.puzzle_elo,
        ratingDelta: res.data.rating_delta,
        ratings: res.data.ratings
      };
    }
    return {};
  }
}
