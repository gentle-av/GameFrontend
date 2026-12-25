import { ApiClient } from '../../../core/http/ApiClient.js';

export interface SavedGoGame {
  id: number;
  board_size: number;
  level: number;
  komi: number;
  player_color: string;
  two_players: boolean;
  status: string;
  winner: string;
  score_text: string;
  black_captures: number;
  white_captures: number;
  moves_count: number;
  created_at: string;
  updated_at: string;
}

export interface SavedGoMove {
  move_number: number;
  color: 'black' | 'white';
  vertex: string;
  captured_count: number;
}

export interface GoSessionDetail extends SavedGoGame {
  moves: SavedGoMove[];
}

export class GoSessionApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public async startSession(params: {
    board_size: number;
    level: number;
    komi: number;
    player_color: string;
    two_players: boolean;
  }): Promise<number> {
    const res = await this.api.post<{ session_id?: number }>(
      '/api/go/session/start',
      params,
      true
    );
    return res.ok && res.data?.session_id ? res.data.session_id : 0;
  }

  public async logMove(params: {
    session_id: number;
    move_number: number;
    color: string;
    vertex: string;
    captured_count: number;
    think_ms: number;
    black_captures: number;
    white_captures: number;
  }): Promise<boolean> {
    if (params.session_id <= 0) {
      return false;
    }
    const res = await this.api.post('/api/go/session/move', params, true);
    return res.ok;
  }

  public async finishSession(params: {
    session_id: number;
    status: string;
    winner: string;
    score_text: string;
    black_captures: number;
    white_captures: number;
  }): Promise<boolean> {
    if (params.session_id <= 0) {
      return false;
    }
    const res = await this.api.post('/api/go/session/finish', params, true);
    return res.ok;
  }

  public async fetchHistory(): Promise<SavedGoGame[]> {
    const res = await this.api.get<{ games?: SavedGoGame[] }>('/api/go/history', true);
    return res.ok && res.data?.games ? res.data.games : [];
  }

  public async fetchSessionDetail(sessionId: number): Promise<GoSessionDetail | null> {
    const res = await this.api.get<{ session?: GoSessionDetail }>(
      `/api/go/session?id=${sessionId}`,
      true
    );
    return res.ok && res.data?.session ? res.data.session : null;
  }
}
