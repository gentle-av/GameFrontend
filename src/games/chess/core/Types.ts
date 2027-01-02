export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';
export type MoveQuality = 'BEST' | 'GOOD' | 'INACCURACY' | 'MISTAKE' | 'BLUNDER';
export type PuzzlePhase = 'ALL' | 'MATE_1' | 'MATE_2' | 'MATE_3' | 'WIN_PIECE';
export type TimeControlCategory = 'UNLIMITED' | 'BULLET' | 'BLITZ' | 'RAPID' | 'CLASSICAL' | 'DAILY';

export interface TimeControlPreset {
  id: string;
  label: string;
  category: TimeControlCategory;
  initialMs: number;
  incrementMs: number;
  perMoveMs?: number;
}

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
  kind?: 'BEST' | 'HISTORY';
}

export interface EngineAnalysisLine {
  rank: number;
  scoreCp: number;
  mateIn: number;
  bestMoveUci: string;
  pvUci: string[];
  pvSan: string[];
  scoreLabel: string;
}

export interface MoveEvalEntry {
  ply: number;
  quality: MoveQuality;
  points: number;
  cp_loss: number;
  best_move?: string;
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

export interface ActiveChessSession {
  id: number;
  level: number;
  player_color: PieceColor;
  moves_count: number;
  uci_moves: string;
  san_moves: string;
  move_score?: number;
  total_think_ms: number;
  analysis_moves: number;
  hints_used: number;
  updated_at: string;
  move_evals?: MoveEvalEntry[];
}

export interface ChessDetailedStats {
  total_games: number;
  wins: number;
  losses: number;
  draws: number;
  white_wins: number;
  black_wins: number;
  total_player_moves: number;
  total_bot_moves: number;
  analysis_moves: number;
  hints_used: number;
  avg_player_think_ms: number;
  total_player_think_ms: number;
  max_player_think_ms: number;
  best_moves?: number;
  good_moves?: number;
  inaccuracies?: number;
  mistakes?: number;
  blunders?: number;
  avg_cp_loss?: number;
  total_move_points?: number;
}

export interface UserChessRatings {
  bot_elo: number;
  pvp_elo: number;
  puzzle_elo: number;
}

export interface MoveNode {
  id: string;
  parentId: string | null;
  uci: string;
  san: string;
  children: MoveNode[];
}

export interface PvpChallenge {
  id: number;
  from_user_id: number;
  from_username: string;
  to_user_id: number;
  to_username: string;
  challenger_color: PieceColor;
  created_at: string;
}

export interface PvpMatch {
  id: number;
  white_user_id: number;
  white_username: string;
  black_user_id: number;
  black_username: string;
  uci_moves: string;
  san_moves: string;
  turn: PieceColor;
  status: 'ACTIVE' | 'FINISHED';
  winner_color?: PieceColor | 'DRAW' | '';
  updated_at: string;
}

export interface PvpPollState {
  incoming: PvpChallenge[];
  active_matches: PvpMatch[];
  finished_matches: PvpMatch[];
  ratings?: UserChessRatings;
}

export interface ChessPuzzleItem {
  id: number;
  phase: Exclude<PuzzlePhase, 'ALL'>;
  player_color: PieceColor;
  fen: string;
  solution_uci: string;
  theme_hint: string;
  rating: number;
  solved_count: number;
  failed_count: number;
}
