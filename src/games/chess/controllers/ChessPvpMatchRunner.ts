import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessMove, GameOutcome, PieceColor, PvpMatch } from '../core/Types.js';
import { ChessPvpService } from '../pvp/ChessPvpService.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';

export class ChessPvpMatchRunner {
  private pvpMatch: PvpMatch | null = null;
  private playerColor: PieceColor = 'w';
  private pvpService: ChessPvpService | null = null;

  public setService(service: ChessPvpService | null): void {
    this.pvpService = service;
  }

  public isActive(): boolean {
    return this.pvpMatch !== null;
  }

  public getMatchId(): number | null {
    return this.pvpMatch?.id ?? null;
  }

  public getPlayerColor(): PieceColor {
    return this.playerColor;
  }

  public clear(): void {
    this.pvpMatch = null;
  }

  public attach(match: PvpMatch, myUserId: number): { isFinished: boolean; playerColor: PieceColor } {
    this.pvpMatch = match;
    this.playerColor = match.white_user_id === myUserId ? 'w' : 'b';
    return {
      isFinished: match.status === 'FINISHED',
      playerColor: this.playerColor
    };
  }

  public sync(
    match: PvpMatch,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator
  ): {
    isCurrentMatch: boolean;
    boardUpdated: boolean;
    lastMove: ChessMove | null;
    becameFinished: boolean;
  } {
    if (!this.pvpMatch || this.pvpMatch.id !== match.id) {
      return { isCurrentMatch: false, boardUpdated: false, lastMove: null, becameFinished: false };
    }
    const prevUci = rules.getUciHistory().join(' ');
    const nextTokens = match.uci_moves.trim().split(/\s+/).filter(Boolean);
    const nextUci = nextTokens.join(' ');
    this.pvpMatch = match;
    let boardUpdated = false;
    let lastMove: ChessMove | null = null;
    if (nextUci !== prevUci) {
      boardUpdated = true;
      const wasAtEnd = navigator.getNavFlags().atEnd;
      const applied = rules.loadFromUciList(nextTokens);
      navigator.buildLinearFromRules(rules);
      if (wasAtEnd && applied) {
        lastMove = applied;
        const movedPiece = rules.getPiece(applied.to.file, applied.to.rank);
        if (movedPiece) {
          animator.animateMove(movedPiece, applied, 190);
        }
      }
    }
    return {
      isCurrentMatch: true,
      boardUpdated,
      lastMove,
      becameFinished: match.status === 'FINISHED'
    };
  }

  public submitMove(rules: ChessRules, outcome: GameOutcome): { isFinished: boolean } {
    if (!this.pvpMatch) {
      return { isFinished: false };
    }
    const uciAfter = rules.getUciHistory();
    const sanAfter = rules.getSanHistory();
    const playerMoveUci = uciAfter[uciAfter.length - 1];
    const lastSan = sanAfter[sanAfter.length - 1] ?? playerMoveUci;
    let finishedResult: 'WIN' | 'LOSS' | 'DRAW' | undefined;
    let isFinished = false;
    if (outcome.status === 'CHECKMATE') {
      finishedResult = outcome.winner === this.playerColor ? 'WIN' : 'LOSS';
      isFinished = true;
    } else if (outcome.status !== 'PLAYING') {
      finishedResult = 'DRAW';
      isFinished = true;
    }
    void this.pvpService?.submitMove(
      this.pvpMatch.id,
      playerMoveUci,
      lastSan,
      uciAfter.join(' '),
      sanAfter.join(' '),
      finishedResult
    );
    return { isFinished };
  }

  public resign(): void {
    if (this.pvpMatch) {
      void this.pvpService?.resignMatch(this.pvpMatch.id);
    }
  }

  public formatStatus(rules: ChessRules, isFinished: boolean): string {
    if (!this.pvpMatch) {
      return '';
    }
    const opponentName =
      this.playerColor === 'w' ? this.pvpMatch.black_username : this.pvpMatch.white_username;
    if (this.pvpMatch.status === 'FINISHED' || isFinished) {
      const winner = this.pvpMatch.winner_color;
      if (winner === 'DRAW') {
        return `PvP (${opponentName}) • Ничья`;
      }
      if (winner === this.playerColor) {
        return `PvP (${opponentName}) • Вы победили!`;
      }
      return `PvP (${opponentName}) • Вы проиграли`;
    }
    const isMyTurn = rules.getTurn() === this.playerColor;
    const checkSuffix = rules.isInCheck(rules.getTurn()) ? ' • ШАХ!' : '';
    return isMyTurn
      ? `PvP vs ${opponentName} • Ваш ход${checkSuffix}`
      : `PvP vs ${opponentName} • Ход соперника...`;
  }
}
