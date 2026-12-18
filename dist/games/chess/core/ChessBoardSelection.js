export class ChessBoardSelection {
    constructor() {
        this.selectedSquare = null;
        this.legalMoves = [];
        this.pendingPromotion = null;
    }
    clear() {
        this.selectedSquare = null;
        this.legalMoves = [];
        this.pendingPromotion = null;
    }
    getSelectedSquare() {
        return this.selectedSquare;
    }
    getLegalMoves() {
        return this.legalMoves;
    }
    isPromoting() {
        return this.pendingPromotion !== null;
    }
    selectSquare(rules, sq, allowedColor) {
        if (this.selectedSquare) {
            const matching = this.legalMoves.filter(m => m.to.file === sq.file && m.to.rank === sq.rank);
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
        }
        else {
            this.selectedSquare = null;
            this.legalMoves = [];
        }
        return { type: 'NONE' };
    }
    resolvePromotion(promo) {
        if (!this.pendingPromotion) {
            return null;
        }
        const { from, to } = this.pendingPromotion;
        this.pendingPromotion = null;
        return { from, to, promotion: promo };
    }
}
//# sourceMappingURL=ChessBoardSelection.js.map