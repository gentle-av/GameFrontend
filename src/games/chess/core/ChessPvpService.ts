import { AuthService } from '../../../auth/AuthService.js';
import { PieceColor, PvpChallenge, PvpMatch, PvpPollState } from './Types.js';
export type PvpListener = (state: PvpPollState) => void;
export type OpponentMoveListener = (match: PvpMatch) => void;
export type MatchStartedListener = (match: PvpMatch) => void;
export type MatchFinishedListener = (match: PvpMatch, myUserId: number) => void;

export class ChessPvpService {
  private authService: AuthService;
  private pollTimer: number | null = null;
  private knownMoveCounts: Map<number, number> = new Map();
  private knownMatchIds: Set<number> = new Set();
  private hasInitialPoll: boolean = false;
  private activeBoardMatchId: number | null = null;
  private listeners: Set<PvpListener> = new Set();
  private moveListeners: Set<OpponentMoveListener> = new Set();
  private matchStartedListeners: Set<MatchStartedListener> = new Set();
  private isPolling: boolean = false;
  private state: PvpPollState = { incoming: [], active_matches: [], finished_matches: [] };
  private notifiedFinishedIds: Set<number> = new Set();
  private matchFinishedListeners: Set<MatchFinishedListener> = new Set();
  private startedAtMs: number = 0;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  public onMatchFinished(listener: MatchFinishedListener): () => void {
    this.matchFinishedListeners.add(listener);
    return () => this.matchFinishedListeners.delete(listener);
  }

  public async poll(): Promise<void> {
    if (this.isPolling) {
      return;
    }
    const headers = this.getHeaders(false);
    const currentUser = this.authService.getUser();
    if (!headers || !currentUser) {
      return;
    }
    this.isPolling = true;
    try {
      const resp = await fetch('/api/chess/pvp/state', {
        headers,
        cache: 'no-store'
      });
      if (!resp.ok) {
        return;
      }
      const json = await resp.json();
      if (!json.success || !json.data) {
        return;
      }
      const nextState: PvpPollState = {
        incoming: json.data.incoming ?? [],
        active_matches: json.data.active_matches ?? [],
        finished_matches: json.data.finished_matches ?? []
      };
      const myUserId = Number(currentUser.userId);
      this.detectNewMatchesAndMoves(nextState.active_matches, myUserId);
      this.detectFinishedMatches(nextState.finished_matches, myUserId);
      this.hasInitialPoll = true;
      this.state = nextState;
      this.listeners.forEach(fn => fn(this.state));
    } catch {
    } finally {
      this.isPolling = false;
    }
  }

  private detectFinishedMatches(finishedMatches: PvpMatch[], myUserId: number): void {
    for (const match of finishedMatches) {
      if (this.notifiedFinishedIds.has(match.id)) {
        continue;
      }
      const wasActiveInSession =
        this.knownMatchIds.has(match.id) || this.activeBoardMatchId === match.id;
      const finishedTimeMs = this.parseServerTimestamp(match.updated_at);
      const isRecent = finishedTimeMs >= this.startedAtMs;
      this.notifiedFinishedIds.add(match.id);
      this.knownMoveCounts.delete(match.id);
      this.knownMatchIds.delete(match.id);
      if (this.hasInitialPoll || wasActiveInSession || isRecent) {
        this.matchFinishedListeners.forEach(fn => fn(match, myUserId));
      }
    }
  }

  private parseServerTimestamp(raw: string): number {
    if (!raw) {
      return 0;
    }
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
    const parsed = Date.parse(normalized);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
    const utcParsed = Date.parse(`${normalized}Z`);
    return Number.isNaN(utcParsed) ? Date.now() : utcParsed;
  }

  public start(intervalMs: number = 2500): void {
    this.startedAtMs = Date.now() - 10000;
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
    this.knownMoveCounts.clear();
    this.knownMatchIds.clear();
    this.notifiedFinishedIds.clear();
    this.hasInitialPoll = false;
  }

  public setActiveBoardMatchId(matchId: number | null): void {
    this.activeBoardMatchId = matchId;
    if (matchId !== null) {
      this.knownMatchIds.add(matchId);
    }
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
    const headers = this.getHeaders(true);
    if (!headers) {
      return { ok: false, error: 'Не авторизован' };
    }
    try {
      const resp = await fetch('/api/chess/pvp/challenge', {
        method: 'POST',
        headers,
        body: JSON.stringify({ target_user_id: targetUserId, color })
      });
      const json = await resp.json();
      if (resp.ok && json.success) {
        await this.poll();
        return { ok: true };
      }
      return { ok: false, error: json.error ?? 'Не удалось отправить вызов' };
    } catch {
      return { ok: false, error: 'Сервер недоступен' };
    }
  }

  public async respondChallenge(
    challengeId: number,
    accept: boolean
  ): Promise<PvpMatch | null> {
    const headers = this.getHeaders(true);
    if (!headers) {
      return null;
    }
    try {
      const resp = await fetch('/api/chess/pvp/respond', {
        method: 'POST',
        headers,
        body: JSON.stringify({ challenge_id: challengeId, action: accept ? 'accept' : 'decline' })
      });
      const json = await resp.json();
      if (resp.ok && json.success && json.data?.match) {
        const created = json.data.match as PvpMatch;
        this.knownMatchIds.add(created.id);
        await this.poll();
        return created;
      }
      await this.poll();
    } catch {
    }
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
    const headers = this.getHeaders(true);
    if (!headers) {
      return null;
    }
    const pliesCount = uciMoves.trim().split(/\s+/).filter(Boolean).length;
    const nextTurn: PieceColor = pliesCount % 2 === 1 ? 'b' : 'w';
    try {
      const resp = await fetch('/api/chess/pvp/move', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          match_id: matchId,
          uci,
          san,
          uci_moves: uciMoves,
          san_moves: sanMoves,
          next_turn: nextTurn,
          result: finishedResult ?? ''
        })
      });
      const json = await resp.json();
      if (resp.ok && json.success && json.data?.match) {
        const updated = json.data.match as PvpMatch;
        const plies = updated.uci_moves.trim().split(/\s+/).filter(Boolean).length;
        this.knownMoveCounts.set(updated.id, plies);
        await this.poll();
        return updated;
      }
      await this.poll();
    } catch {
    }
    return null;
  }

  public async resignMatch(matchId: number): Promise<void> {
    const headers = this.getHeaders(true);
    if (!headers) {
      return;
    }
    try {
      await fetch('/api/chess/pvp/resign', {
        method: 'POST',
        headers,
        body: JSON.stringify({ match_id: matchId })
      });
      await this.poll();
    } catch {
    }
  }

  private detectNewMatchesAndMoves(matches: PvpMatch[], myUserId: number): void {
    const activeIds = new Set<number>();
    for (const match of matches) {
      activeIds.add(match.id);
      const isNewMatch = this.hasInitialPoll && !this.knownMatchIds.has(match.id);
      this.knownMatchIds.add(match.id);
      const plies = match.uci_moves.trim().split(/\s+/).filter(Boolean).length;
      const prevPlies = this.knownMoveCounts.get(match.id);
      this.knownMoveCounts.set(match.id, plies);
      if (isNewMatch && match.status === 'ACTIVE' && this.activeBoardMatchId !== match.id) {
        this.matchStartedListeners.forEach(fn => fn(match));
        continue;
      }
      const myColor: PieceColor = match.white_user_id === myUserId ? 'w' : 'b';
      const isMyTurn = match.turn === myColor && match.status === 'ACTIVE';
      if (prevPlies !== undefined && plies > prevPlies && isMyTurn) {
        if (this.activeBoardMatchId !== match.id) {
          this.moveListeners.forEach(fn => fn(match));
        }
      }
    }
    for (const id of Array.from(this.knownMoveCounts.keys())) {
      if (!activeIds.has(id)) {
        this.knownMoveCounts.delete(id);
        this.knownMatchIds.delete(id);
      }
    }
  }

  private getHeaders(withJson: boolean): Record<string, string> | null {
    const token = this.authService.getSessionId();
    if (!token) {
      return null;
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (withJson) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }
}
