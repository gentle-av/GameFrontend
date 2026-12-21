import { ApiClient } from '../../core/http/ApiClient.js';

export interface UserGameStats {
  game_id: string;
  title?: string;
  best_score: number;
  best_level: number;
  best_lines: number;
  games_played: number;
}

export interface LeaderboardEntry {
  username: string;
  score: number;
  level: number;
  lines: number;
}

export interface GameHistoryEntry {
  id: number;
  game_id: string;
  title: string;
  score: number;
  level: number;
  lines: number;
  played_at: string;
}

export interface GameStatsBundle {
  user: UserGameStats;
  leaderboard: LeaderboardEntry[];
}

export interface AllStatsBundle {
  games: UserGameStats[];
  leaderboards: Record<string, LeaderboardEntry[]>;
  history: GameHistoryEntry[];
}

export interface ScoreSubmission {
  game_id: string;
  score: number;
  level?: number;
  lines?: number;
}

export class StatsApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async fetchAllStats(): Promise<AllStatsBundle | null> {
    const res = await this.api.get<AllStatsBundle>('/api/stats', true);
    return res.ok ? (res.data ?? null) : null;
  }

  public async fetchStats(gameId: string): Promise<GameStatsBundle | null> {
    const res = await this.api.get<GameStatsBundle>(
      `/api/stats/${encodeURIComponent(gameId)}`,
      true
    );
    return res.ok ? (res.data ?? null) : null;
  }

  public async submitScore(submission: ScoreSubmission): Promise<GameStatsBundle | null> {
    const res = await this.api.post<GameStatsBundle>(
      '/api/stats',
      {
        game_id: submission.game_id,
        score: submission.score,
        level: submission.level ?? 1,
        lines: submission.lines ?? 0
      },
      true
    );
    return res.ok ? (res.data ?? null) : null;
  }
}
