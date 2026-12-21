import { PieceColor, PvpMatch } from '../core/Types.js';

export interface PvpDiffEvents {
  startedMatches: PvpMatch[];
  opponentMovedMatches: PvpMatch[];
  finishedMatches: PvpMatch[];
}

export class PvpStateDiffer {
  private knownMoveCounts: Map<number, number> = new Map();
  private knownMatchIds: Set<number> = new Set();
  private notifiedFinishedIds: Set<number> = new Set();
  private hasInitialPoll: boolean = false;
  private activeBoardMatchId: number | null = null;
  private startedAtMs: number = 0;

  public markSessionStarted(): void {
    this.startedAtMs = Date.now() - 10000;
  }

  public reset(): void {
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

  public recordAcceptedMatch(matchId: number): void {
    this.knownMatchIds.add(matchId);
  }

  public recordSubmittedMove(matchId: number, pliesCount: number): void {
    this.knownMoveCounts.set(matchId, pliesCount);
  }

  public computeDiff(
    activeMatches: PvpMatch[],
    finishedMatches: PvpMatch[],
    myUserId: number
  ): PvpDiffEvents {
    const startedMatches: PvpMatch[] = [];
    const opponentMovedMatches: PvpMatch[] = [];
    const newlyFinished: PvpMatch[] = [];
    const activeIds = new Set<number>();
    for (const match of activeMatches) {
      activeIds.add(match.id);
      const isNewMatch = this.hasInitialPoll && !this.knownMatchIds.has(match.id);
      this.knownMatchIds.add(match.id);
      const plies = match.uci_moves.trim().split(/\s+/).filter(Boolean).length;
      const prevPlies = this.knownMoveCounts.get(match.id);
      this.knownMoveCounts.set(match.id, plies);
      if (isNewMatch && match.status === 'ACTIVE' && this.activeBoardMatchId !== match.id) {
        startedMatches.push(match);
        continue;
      }
      const myColor: PieceColor = match.white_user_id === myUserId ? 'w' : 'b';
      const isMyTurn = match.turn === myColor && match.status === 'ACTIVE';
      if (prevPlies !== undefined && plies > prevPlies && isMyTurn) {
        if (this.activeBoardMatchId !== match.id) {
          opponentMovedMatches.push(match);
        }
      }
    }
    for (const id of Array.from(this.knownMoveCounts.keys())) {
      if (!activeIds.has(id)) {
        this.knownMoveCounts.delete(id);
        this.knownMatchIds.delete(id);
      }
    }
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
        newlyFinished.push(match);
      }
    }
    this.hasInitialPoll = true;
    return { startedMatches, opponentMovedMatches, finishedMatches: newlyFinished };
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
}
