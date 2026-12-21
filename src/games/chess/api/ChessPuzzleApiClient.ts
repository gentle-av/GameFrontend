import { ApiClient } from '../../../core/http/ApiClient.js';
import {
  ChessPuzzleItem,
  ChessPuzzleSummary,
  PuzzlePhase,
  UserChessRatings
} from '../core/Types.js';

export class ChessPuzzleApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async generateFromHistory(): Promise<{
    ok: boolean;
    created: number;
    scannedGames: number;
    summary?: ChessPuzzleSummary;
    ratings?: UserChessRatings;
    error?: string;
  }> {
    const res = await this.api.post<{
      created?: number;
      scanned_games?: number;
      summary?: ChessPuzzleSummary;
      ratings?: UserChessRatings;
    }>('/api/chess/puzzles/generate', {}, true);
    if (res.ok && res.data) {
      return {
        ok: true,
        created: res.data.created ?? 0,
        scannedGames: res.data.scanned_games ?? 0,
        summary: res.data.summary,
        ratings: res.data.ratings
      };
    }
    return { ok: false, created: 0, scannedGames: 0, error: res.error };
  }

  public async fetchNextPuzzle(
    phase: PuzzlePhase,
    excludeId: number = 0
  ): Promise<{
    ok: boolean;
    puzzle: ChessPuzzleItem | null;
    summary?: ChessPuzzleSummary;
    ratings?: UserChessRatings;
    error?: string;
  }> {
    const url = `/api/chess/puzzles/next?phase=${encodeURIComponent(phase)}&exclude_id=${excludeId}`;
    const res = await this.api.get<{
      puzzle?: ChessPuzzleItem | null;
      summary?: ChessPuzzleSummary;
      ratings?: UserChessRatings;
    }>(url, true);
    if (res.ok && res.data) {
      return {
        ok: true,
        puzzle: res.data.puzzle ?? null,
        summary: res.data.summary,
        ratings: res.data.ratings
      };
    }
    return { ok: false, puzzle: null, error: res.error };
  }

  public async recordAttempt(
    puzzleId: number,
    solved: boolean
  ): Promise<{
    summary?: ChessPuzzleSummary;
    puzzleElo?: number;
    ratingDelta?: number;
    ratings?: UserChessRatings;
  }> {
    const res = await this.api.post<{
      summary?: ChessPuzzleSummary;
      puzzle_elo?: number;
      rating_delta?: number;
      ratings?: UserChessRatings;
    }>('/api/chess/puzzles/attempt', { puzzle_id: puzzleId, solved }, true);
    if (res.ok && res.data) {
      return {
        summary: res.data.summary,
        puzzleElo: res.data.puzzle_elo,
        ratingDelta: res.data.rating_delta,
        ratings: res.data.ratings
      };
    }
    return {};
  }
}
