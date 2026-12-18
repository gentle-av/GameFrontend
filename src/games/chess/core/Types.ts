export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface Square {
  file: number;
  rank: number;
}

export interface ChessMove {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  isCastleKing?: boolean;
  isCastleQueen?: boolean;
  isEnPassant?: boolean;
  captured?: ChessPiece;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export type GameOutcome =
  | { status: 'PLAYING' }
  | { status: 'CHECKMATE'; winner: PieceColor }
  | { status: 'STALEMATE' }
  | { status: 'DRAW_INSUFFICIENT' };

export interface ChessLevelInfo {
  level: number;
  title: string;
  elo: number;
  engineLabel: string;
}

export interface MoveAnimation {
  piece: ChessPiece;
  from: Square;
  to: Square;
  startTime: number;
  durationMs: number;
  restoredPiece?: ChessPiece;
  restoredSquare?: Square;
}

export interface HintArrow {
  from: Square;
  to: Square;
}

export interface SavedChessGame {
  id: number;
  level: number;
  player_color: PieceColor;
  result: 'WIN' | 'LOSS' | 'DRAW';
  score: number;
  moves_count: number;
  uci_moves: string;
  san_moves: string;
  played_at: string;
}

export interface MoveNode {
  id: string;
  parentId: string | null;
  uci: string;
  san: string;
  children: MoveNode[];
}
