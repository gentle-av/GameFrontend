import { ChessMove, ChessPiece, PieceColor } from './Types.js';

export class ChessSanFormatter {

  public formatMove(
    move: ChessMove,
    movingPiece: ChessPiece | null,
    allLegalMoves: ChessMove[],
    getPieceAt: (file: number, rank: number) => ChessPiece | null,
    fallbackUci: string
  ): string {
    if (move.isCastleKing) {
      return 'O-O';
    }
    if (move.isCastleQueen) {
      return 'O-O-O';
    }
    if (!movingPiece) {
      return fallbackUci;
    }
    const files = 'abcdefgh';
    const dest = `${files[move.to.file]}${move.to.rank + 1}`;
    const isCapture = Boolean(move.captured || move.isEnPassant);
    if (movingPiece.type === 'p') {
      const prefix = isCapture ? `${files[move.from.file]}x` : '';
      const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
      return `${prefix}${dest}${promo}`;
    }
    const letter = movingPiece.type.toUpperCase();
    const peers = allLegalMoves.filter(other => {
      if (other.from.file === move.from.file && other.from.rank === move.from.rank) {
        return false;
      }
      if (other.to.file !== move.to.file || other.to.rank !== move.to.rank) {
        return false;
      }
      const otherPiece = getPieceAt(other.from.file, other.from.rank);
      return otherPiece?.type === movingPiece.type;
    });
    let disambig = '';
    if (peers.length > 0) {
      const sameFile = peers.some(p => p.from.file === move.from.file);
      const sameRank = peers.some(p => p.from.rank === move.from.rank);
      if (!sameFile) {
        disambig = files[move.from.file];
      } else if (!sameRank) {
        disambig = (move.from.rank + 1).toString();
      } else {
        disambig = `${files[move.from.file]}${move.from.rank + 1}`;
      }
    }
    return `${letter}${disambig}${isCapture ? 'x' : ''}${dest}`;
  }

  public getCheckSuffix(legalMovesCount: number, isInCheck: boolean): string {
    if (legalMovesCount === 0 && isInCheck) {
      return '#';
    }
    if (isInCheck) {
      return '+';
    }
    return '';
  }

  public formatPreview(sanString: string, maxPlies: number = 16): string {
    const tokens = sanString.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      return '—';
    }
    const parts: string[] = [];
    for (let i = 0; i < Math.min(tokens.length, maxPlies); i += 2) {
      const num = Math.floor(i / 2) + 1;
      const w = tokens[i];
      const b = tokens[i + 1] ?? '';
      parts.push(`${num}. ${w} ${b}`.trim());
    }
    return tokens.length > maxPlies ? `${parts.join(' ')} ...` : parts.join(' ');
  }
}
