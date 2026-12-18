import { ChessRules } from '../core/ChessRules.js';
import { ChessMove, ChessPiece, MoveAnimation } from '../core/Types.js';

export class ChessBoardAnimator {
  private animation: MoveAnimation | null = null;
  private jumpFlashStart: number = 0;

  public reset(): void {
    this.animation = null;
    this.jumpFlashStart = 0;
  }

  public clearAnimation(): void {
    this.animation = null;
  }

  public triggerJumpFlash(): void {
    this.animation = null;
    this.jumpFlashStart = performance.now();
  }

  public animateMove(piece: ChessPiece, move: ChessMove, durationMs: number): void {
    this.animation = {
      piece,
      from: move.from,
      to: move.to,
      startTime: performance.now(),
      durationMs
    };
  }

  public animateUndoMove(rules: ChessRules, undoneMove: ChessMove, durationMs: number = 145): void {
    const returnedPiece = rules.getPiece(undoneMove.from.file, undoneMove.from.rank);
    if (!returnedPiece) {
      this.animation = null;
      return;
    }
    const restoredSq = undoneMove.isEnPassant
      ? { file: undoneMove.to.file, rank: undoneMove.from.rank }
      : undoneMove.to;
    const restoredPiece = undoneMove.captured
      ? (rules.getPiece(restoredSq.file, restoredSq.rank) ?? undefined)
      : undefined;
    this.animation = {
      piece: returnedPiece,
      from: undoneMove.to,
      to: undoneMove.from,
      startTime: performance.now(),
      durationMs,
      restoredPiece,
      restoredSquare: restoredPiece ? restoredSq : undefined
    };
  }

  public getAnimation(): MoveAnimation | null {
    return this.animation;
  }

  public getJumpFlashStart(): number {
    return this.jumpFlashStart;
  }
}
