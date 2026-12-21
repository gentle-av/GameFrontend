import { AuthSessionStore } from '../../../auth/state/AuthSessionStore.js';
import { ApiClient } from '../../../core/http/ApiClient.js';
import { ChessPvpApiClient } from '../api/ChessPvpApiClient.js';
import { PieceColor, PvpMatch, PvpPollState } from '../core/Types.js';
import { PvpStateDiffer } from './PvpStateDiffer.js';
export type PvpListener = (state: PvpPollState) => void;
export type OpponentMoveListener = (match: PvpMatch) => void;
export type MatchStartedListener = (match: PvpMatch) => void;
export type MatchFinishedListener = (match: PvpMatch, myUserId: number) => void;

export class ChessPvpService {
  private authStore: AuthSessionStore;
  private pvpApi: ChessPvpApiClient;
  private differ: PvpStateDiffer = new PvpStateDiffer();
  private pollTimer: number | null = null;
  private listeners: Set<PvpListener> = new Set();
  private moveListeners: Set<OpponentMoveListener> = new Set();
  private matchStartedListeners: Set<MatchStartedListener> = new Set();
  private matchFinishedListeners: Set<MatchFinishedListener> = new Set();
  private isPolling: boolean = false;
  private state: PvpPollState = { incoming: [], active_matches: [], finished_matches: [] };

  constructor(authStore: AuthSessionStore, api: ApiClient = new ApiClient()) {
    this.authStore = authStore;
    this.pvpApi = new ChessPvpApiClient(api);
  }

  public onMatchFinished(listener: MatchFinishedListener): () => void {
    this.matchFinishedListeners.add(listener);
    return () => this.matchFinishedListeners.delete(listener);
  }

  public async poll(): Promise<void> {
    if (this.isPolling) {
      return;
    }
    const currentUser = this.authStore.getUser();
    if (!currentUser) {
      return;
    }
    this.isPolling = true;
    try {
      const res = await this.pvpApi.fetchState();
      if (!res.ok || !res.data) {
        return;
      }
      const nextState: PvpPollState = {
        incoming: res.data.incoming ?? [],
        active_matches: res.data.active_matches ?? [],
        finished_matches: res.data.finished_matches ?? [],
        ratings: res.data.ratings ?? this.state.ratings
      };
      const myUserId = Number(currentUser.userId);
      const events = this.differ.computeDiff(
        nextState.active_matches,
        nextState.finished_matches,
        myUserId
      );
      events.startedMatches.forEach(m => this.matchStartedListeners.forEach(fn => fn(m)));
      events.opponentMovedMatches.forEach(m => this.moveListeners.forEach(fn => fn(m)));
      events.finishedMatches.forEach(m =>
        this.matchFinishedListeners.forEach(fn => fn(m, myUserId))
      );
      this.state = nextState;
      this.listeners.forEach(fn => fn(this.state));
    } finally {
      this.isPolling = false;
    }
  }

  public start(intervalMs: number = 2500): void {
    this.differ.markSessionStarted();
    void this.poll();
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }
    this.pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.poll();
      }
    }, intervalMs);
  }

  public stop(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.state = { incoming: [], active_matches: [], finished_matches: [] };
    this.differ.reset();
  }

  public setActiveBoardMatchId(matchId: number | null): void {
    this.differ.setActiveBoardMatchId(matchId);
  }

  public getState(): PvpPollState {
    return this.state;
  }

  public getMatchById(matchId: number): PvpMatch | undefined {
    return this.state.active_matches.find(m => m.id === matchId);
  }

  public subscribe(listener: PvpListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  public onOpponentMove(listener: OpponentMoveListener): () => void {
    this.moveListeners.add(listener);
    return () => this.moveListeners.delete(listener);
  }

  public onMatchStarted(listener: MatchStartedListener): () => void {
    this.matchStartedListeners.add(listener);
    return () => this.matchStartedListeners.delete(listener);
  }

  public async sendChallenge(
    targetUserId: number,
    color: PieceColor = 'w'
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await this.pvpApi.sendChallenge(targetUserId, color);
    if (res.ok) {
      await this.poll();
      return { ok: true };
    }
    return { ok: false, error: res.error ?? 'Не удалось отправить вызов' };
  }

  public async respondChallenge(
    challengeId: number,
    accept: boolean
  ): Promise<PvpMatch | null> {
    const res = await this.pvpApi.respondChallenge(challengeId, accept);
    if (res.ok && res.data?.match) {
      const created = res.data.match;
      this.differ.recordAcceptedMatch(created.id);
      await this.poll();
      return created;
    }
    await this.poll();
    return null;
  }

  public async submitMove(
    matchId: number,
    uci: string,
    san: string,
    uciMoves: string,
    sanMoves: string,
    finishedResult?: 'WIN' | 'LOSS' | 'DRAW'
  ): Promise<PvpMatch | null> {
    const pliesCount = uciMoves.trim().split(/\s+/).filter(Boolean).length;
    const nextTurn: PieceColor = pliesCount % 2 === 1 ? 'b' : 'w';
    const res = await this.pvpApi.submitMove({
      match_id: matchId,
      uci,
      san,
      uci_moves: uciMoves,
      san_moves: sanMoves,
      next_turn: nextTurn,
      result: finishedResult ?? ''
    });
    if (res.ok && res.data?.match) {
      const updated = res.data.match;
      const plies = updated.uci_moves.trim().split(/\s+/).filter(Boolean).length;
      this.differ.recordSubmittedMove(updated.id, plies);
      await this.poll();
      return updated;
    }
    await this.poll();
    return null;
  }

  public async resignMatch(matchId: number): Promise<void> {
    await this.pvpApi.resignMatch(matchId);
    await this.poll();
  }
}
