export class ChessBoardAnimator {
    constructor() {
        this.animation = null;
    }
    clearAnimation() {
        this.animation = null;
    }
    triggerJumpFlash() {
        this.animation = null;
    }
    animateMove(piece, move, durationMs) {
        this.animation = {
            piece,
            from: move.from,
            to: move.to,
            startTime: performance.now(),
            durationMs
        };
    }
    animateUndoMove(rules, undoneMove, durationMs = 145) {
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
    reset() {
        this.animation = null;
    }
    getAnimation() {
        return this.animation;
    }
}
//# sourceMappingURL=ChessBoardAnimator.js.map