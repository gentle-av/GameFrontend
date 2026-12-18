import { ChessRules } from './ChessRules.js';
import { ChessMove, PieceColor, PromotionPiece, Square } from './Types.js';

export type SelectionClickResult =
  | { type: 'NONE' }
  | { type: 'PROMOTION_REQUIRED' }
  | { type: 'MOVE'; move: ChessMove };

export class ChessBoardSelection {
  private selectedSquare: Square | null = null;
  private legalMoves: ChessMove[] = [];
  private pendingPromotion: { from: Square; to: Square } | null = null;

  public clear(): void {
    this.selectedSquare = null;
    this.legalMoves = [];
    this.pendingPromotion = null;
  }

  public getSelectedSquare(): Square | null {
    return this.selectedSquare;
  }

  public getLegalMoves(): ChessMove[] {
    return this.legalMoves;
  }

  public isPromoting(): boolean {
    return this.pendingPromotion !== null;
  }

  public selectSquare(rules: ChessRules, sq: Square, allowedColor: PieceColor): SelectionClickResult {
    if (this.selectedSquare) {
      const matching = this.legalMoves.filter(
        m => m.to.file === sq.file && m.to.rank === sq.rank
      );
      if (matching.length > 0) {
        if (matching.some(m => m.promotion !== undefined)) {
          this.pendingPromotion = { from: this.selectedSquare, to: sq };
          return { type: 'PROMOTION_REQUIRED' };
        }
        return { type: 'MOVE', move: matching[0] };
      }
    }
    const piece = rules.getPiece(sq.file, sq.rank);
    if (piece && piece.color === allowedColor) {
      this.selectedSquare = sq;
      this.legalMoves = rules.getLegalMovesForSquare(sq.file, sq.rank);
    } else {
      this.selectedSquare = null;
      this.legalMoves = [];
    }
    return { type: 'NONE' };
  }

  public resolvePromotion(promo: PromotionPiece): ChessMove | null {
    if (!this.pendingPromotion) {
      return null;
    }
    const { from, to } = this.pendingPromotion;
    this.pendingPromotion = null;
    return { from, to, promotion: promo };
  }
}
