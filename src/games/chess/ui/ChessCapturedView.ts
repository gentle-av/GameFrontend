import { ChessRules } from '../core/ChessRules.js';
import { ChessPalette } from '../core/ChessTheme.js';
import { PieceColor, PieceType } from '../core/Types.js';
import { ChessPieceRenderer } from '../renderers/ChessPieceRenderer.js';

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0
};
const DISPLAY_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

export class ChessCapturedView {
  private topContainer: HTMLElement;
  private bottomContainer: HTMLElement;
  private pieceRenderer: ChessPieceRenderer = new ChessPieceRenderer();

  constructor(topContainer: HTMLElement, bottomContainer: HTMLElement) {
    this.topContainer = topContainer;
    this.bottomContainer = bottomContainer;
  }

  public render(rules: ChessRules, flipped: boolean, palette: ChessPalette): void {
    const { capturedByWhite, capturedByBlack, whiteAdvantage } = this.computeCaptured(rules);
    const topSide: PieceColor = flipped ? 'w' : 'b';
    const bottomSide: PieceColor = flipped ? 'b' : 'w';
    this.renderStrip(
      this.topContainer,
      topSide === 'w' ? capturedByWhite : capturedByBlack,
      topSide === 'w' ? 'b' : 'w',
      topSide === 'w' ? Math.max(0, whiteAdvantage) : Math.max(0, -whiteAdvantage),
      palette
    );
    this.renderStrip(
      this.bottomContainer,
      bottomSide === 'w' ? capturedByWhite : capturedByBlack,
      bottomSide === 'w' ? 'b' : 'w',
      bottomSide === 'w' ? Math.max(0, whiteAdvantage) : Math.max(0, -whiteAdvantage),
      palette
    );
  }

  private computeCaptured(rules: ChessRules): {
    capturedByWhite: PieceType[];
    capturedByBlack: PieceType[];
    whiteAdvantage: number;
  } {
    const initial: Record<PieceColor, Record<PieceType, number>> = {
      w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
      b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }
    };
    const current: Record<PieceColor, Record<PieceType, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }
    };
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const piece = rules.getPiece(file, rank);
        if (piece) {
          current[piece.color][piece.type] += 1;
        }
      }
    }
    const uciHistory = rules.getUciHistory();
    uciHistory.forEach((uci, idx) => {
      if (uci.length >= 5) {
        const side: PieceColor = idx % 2 === 0 ? 'w' : 'b';
        const promo = uci[4].toLowerCase() as PieceType;
        if (promo in initial[side]) {
          initial[side].p -= 1;
          initial[side][promo] += 1;
        }
      }
    });
    const capturedByWhite: PieceType[] = [];
    const capturedByBlack: PieceType[] = [];
    let whiteMaterial = 0;
    let blackMaterial = 0;
    DISPLAY_ORDER.forEach(type => {
      const lostBlack = Math.max(0, initial.b[type] - current.b[type]);
      for (let i = 0; i < lostBlack; i++) {
        capturedByWhite.push(type);
      }
      const lostWhite = Math.max(0, initial.w[type] - current.w[type]);
      for (let i = 0; i < lostWhite; i++) {
        capturedByBlack.push(type);
      }
      whiteMaterial += current.w[type] * PIECE_VALUES[type];
      blackMaterial += current.b[type] * PIECE_VALUES[type];
    });
    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: whiteMaterial - blackMaterial
    };
  }

  private renderStrip(
    container: HTMLElement,
    pieces: PieceType[],
    pieceColor: PieceColor,
    advantage: number,
    palette: ChessPalette
  ): void {
    container.innerHTML = '';
    if (pieces.length === 0 && advantage <= 0) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const iconSize = 26;
    const canvasSize = Math.round(iconSize * dpr);
    pieces.forEach(type => {
      const canvas = document.createElement('canvas');
      canvas.className = 'chess-captured-icon';
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (pieceColor === 'b') {
          ctx.save();
          ctx.shadowColor = 'rgba(235, 219, 178, 0.38)';
          ctx.shadowBlur = Math.max(2, canvasSize * 0.14);
          this.pieceRenderer.render(
            ctx,
            { color: pieceColor, type },
            canvasSize / 2,
            canvasSize * 0.52,
            canvasSize * 1.05,
            palette
          );
          ctx.restore();
        } else {
          this.pieceRenderer.render(
            ctx,
            { color: pieceColor, type },
            canvasSize / 2,
            canvasSize * 0.52,
            canvasSize * 1.05,
            palette
          );
        }
      }
      container.appendChild(canvas);
    });
    if (advantage > 0) {
      const badge = document.createElement('span');
      badge.className = 'chess-captured-adv';
      badge.textContent = `+${advantage}`;
      container.appendChild(badge);
    }
  }
}
