import { AuthService } from '../auth/AuthService.js';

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

interface StatsApiResponse {
  success: boolean;
  data?: GameStatsBundle;
}

interface AllStatsApiResponse {
  success: boolean;
  data?: AllStatsBundle;
}

export class StatsService {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  public async fetchAllStats(): Promise<AllStatsBundle | null> {
    const token = this.authService.getSessionId();
    if (!token) {
      return null;
    }
    try {
      const response = await fetch('/api/stats', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const payload = (await response.json()) as AllStatsApiResponse;
      if (response.ok && payload.success && payload.data) {
        return payload.data;
      }
    } catch {
    }
    return null;
  }

  public async fetchStats(gameId: string): Promise<GameStatsBundle | null> {
    const token = this.authService.getSessionId();
    if (!token) {
      return null;
    }
    try {
      const response = await fetch(`/api/stats/${encodeURIComponent(gameId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const payload = (await response.json()) as StatsApiResponse;
      if (response.ok && payload.success && payload.data) {
        return payload.data;
      }
    } catch {
    }
    return null;
  }

  public async submitScore(submission: ScoreSubmission): Promise<GameStatsBundle | null> {
    const token = this.authService.getSessionId();
    if (!token) {
      return null;
    }
    try {
      const response = await fetch('/api/stats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          game_id: submission.game_id,
          score: submission.score,
          level: submission.level ?? 1,
          lines: submission.lines ?? 0
        })
      });
      const payload = (await response.json()) as StatsApiResponse;
      if (response.ok && payload.success && payload.data) {
        return payload.data;
      }
    } catch {
    }
    return null;
  }
}
