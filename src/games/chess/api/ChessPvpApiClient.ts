import { ApiClient, RequestResult } from '../../../core/http/ApiClient.js';
import { PieceColor, PvpMatch, PvpPollState, UserChessRatings } from '../core/Types.js';

export class ChessPvpApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public fetchState(): Promise<RequestResult<PvpPollState>> {
    return this.api.get<PvpPollState>('/api/chess/pvp/state', true);
  }

  public sendChallenge(targetUserId: number, color: PieceColor): Promise<RequestResult<unknown>> {
    return this.api.post('/api/chess/pvp/challenge', { target_user_id: targetUserId, color }, true);
  }

  public respondChallenge(
    challengeId: number,
    accept: boolean
  ): Promise<RequestResult<{ match?: PvpMatch }>> {
    return this.api.post<{ match?: PvpMatch }>(
      '/api/chess/pvp/respond',
      { challenge_id: challengeId, action: accept ? 'accept' : 'decline' },
      true
    );
  }

  public submitMove(payload: {
    match_id: number;
    uci: string;
    san: string;
    uci_moves: string;
    san_moves: string;
    next_turn: PieceColor;
    result: string;
  }): Promise<RequestResult<{ match?: PvpMatch; ratings?: UserChessRatings }>> {
    return this.api.post<{ match?: PvpMatch; ratings?: UserChessRatings }>(
      '/api/chess/pvp/move',
      payload,
      true
    );
  }

  public resignMatch(
    matchId: number
  ): Promise<RequestResult<{ match?: PvpMatch; ratings?: UserChessRatings }>> {
    return this.api.post<{ match?: PvpMatch; ratings?: UserChessRatings }>(
      '/api/chess/pvp/resign',
      { match_id: matchId },
      true
    );
  }
}
