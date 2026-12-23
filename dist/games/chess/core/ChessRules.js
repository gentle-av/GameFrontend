import { ChessMoveGenerator } from './ChessMoveGenerator.js';
import { ChessSanFormatter } from './ChessSanFormatter.js';
export class ChessRules {
    constructor() {
        this.board = [];
        this.turn = 'w';
        this.castling = { wK: true, wQ: true, bK: true, bQ: true };
        this.enPassantTarget = null;
        this.startFen = null;
        this.uciHistory = [];
        this.sanHistory = [];
        this.moveGenerator = new ChessMoveGenerator();
        this.sanFormatter = new ChessSanFormatter();
        this.reset();
    }
    hasLongerSanExtension(rawInput) {
        const clean = rawInput.trim().replace(/[+#!?]+$/g, '').toLowerCase();
        if (!clean) {
            return false;
        }
        const upper = clean.toUpperCase().replace(/0/g, 'O');
        const legalMoves = this.getAllLegalMoves(this.turn);
        if (upper === 'O-O' && legalMoves.some(m => m.isCastleQueen)) {
            return true;
        }
        return legalMoves.some(move => {
            const piece = this.getPiece(move.from.file, move.from.rank);
            const uci = this.moveToUci(move);
            const san = this.sanFormatter
                .formatMove(move, piece, legalMoves, (f, r) => this.getPiece(f, r), uci)
                .toLowerCase();
            return san.length > clean.length && san.startsWith(clean);
        });
    }
    makeSanMove(rawInput) {
        const clean = rawInput.trim().replace(/[+#!?]+$/g, '');
        if (!clean) {
            return null;
        }
        const legalMoves = this.getAllLegalMoves(this.turn);
        const upper = clean.toUpperCase().replace(/0/g, 'O');
        if (upper === 'O-O') {
            const castle = legalMoves.find(m => m.isCastleKing);
            if (castle) {
                this.commitLegalMove(castle);
                return castle;
            }
            return null;
        }
        if (upper === 'O-O-O') {
            const castle = legalMoves.find(m => m.isCastleQueen);
            if (castle) {
                this.commitLegalMove(castle);
                return castle;
            }
            return null;
        }
        const normalizedInput = clean.replace(/x/gi, '');
        const exactMatches = [];
        for (const move of legalMoves) {
            const piece = this.getPiece(move.from.file, move.from.rank);
            const uci = this.moveToUci(move);
            const san = this.sanFormatter.formatMove(move, piece, legalMoves, (f, r) => this.getPiece(f, r), uci);
            const normalizedSan = san.replace(/x/gi, '');
            if (san === clean || normalizedSan === normalizedInput) {
                exactMatches.push(move);
            }
            else if (san.toLowerCase() === clean.toLowerCase() ||
                normalizedSan.toLowerCase() === normalizedInput.toLowerCase()) {
                if (piece && piece.type !== 'p') {
                    exactMatches.push(move);
                }
            }
        }
        if (exactMatches.length === 1) {
            this.commitLegalMove(exactMatches[0]);
            return exactMatches[0];
        }
        const overSpecified = this.matchOverSpecifiedMove(normalizedInput, legalMoves);
        if (overSpecified) {
            this.commitLegalMove(overSpecified);
            return overSpecified;
        }
        return null;
    }
    matchOverSpecifiedMove(normalizedInput, legalMoves) {
        const pieceMatch = normalizedInput.match(/^([NBRQK])([a-h])?([1-8])?([a-h][1-8])$/i);
        if (!pieceMatch) {
            return null;
        }
        const pieceType = pieceMatch[1].toLowerCase();
        const fromFileChar = pieceMatch[2]?.toLowerCase();
        const fromRankChar = pieceMatch[3];
        const destSq = this.parseSquare(pieceMatch[4].toLowerCase());
        if (!destSq) {
            return null;
        }
        const candidates = legalMoves.filter(move => {
            if (move.to.file !== destSq.file || move.to.rank !== destSq.rank) {
                return false;
            }
            const piece = this.getPiece(move.from.file, move.from.rank);
            if (!piece || piece.type !== pieceType) {
                return false;
            }
            if (fromFileChar && 'abcdefgh'[move.from.file] !== fromFileChar) {
                return false;
            }
            if (fromRankChar && (move.from.rank + 1).toString() !== fromRankChar) {
                return false;
            }
            return true;
        });
        return candidates.length === 1 ? candidates[0] : null;
    }
    reset() {
        this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
        const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
        for (let f = 0; f < 8; f++) {
            this.board[0][f] = { color: 'w', type: backRank[f] };
            this.board[1][f] = { color: 'w', type: 'p' };
            this.board[6][f] = { color: 'b', type: 'p' };
            this.board[7][f] = { color: 'b', type: backRank[f] };
        }
        this.turn = 'w';
        this.castling = { wK: true, wQ: true, bK: true, bQ: true };
        this.enPassantTarget = null;
        this.startFen = null;
        this.uciHistory = [];
        this.sanHistory = [];
    }
    getPiece(file, rank) {
        if (file < 0 || file > 7 || rank < 0 || rank > 7) {
            return null;
        }
        return this.board[rank][file];
    }
    getTurn() {
        return this.turn;
    }
    getUciHistory() {
        return [...this.uciHistory];
    }
    getSanHistory() {
        return [...this.sanHistory];
    }
    clonePosition() {
        const copy = new ChessRules();
        copy.board = this.board.map(row => row.map(cell => (cell ? { ...cell } : null)));
        copy.turn = this.turn;
        copy.castling = { ...this.castling };
        copy.enPassantTarget = this.enPassantTarget ? { ...this.enPassantTarget } : null;
        copy.startFen = this.startFen;
        copy.uciHistory = [...this.uciHistory];
        copy.sanHistory = [...this.sanHistory];
        return copy;
    }
    loadFromFen(fen) {
        const parts = fen.trim().split(/\s+/);
        if (parts.length < 2) {
            return false;
        }
        const rows = parts[0].split('/');
        if (rows.length !== 8) {
            return false;
        }
        this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
        for (let r = 0; r < 8; r++) {
            const rank = 7 - r;
            let file = 0;
            for (const ch of rows[r]) {
                if (ch >= '1' && ch <= '8') {
                    file += ch.charCodeAt(0) - 48;
                }
                else {
                    const lower = ch.toLowerCase();
                    if (!['p', 'n', 'b', 'r', 'q', 'k'].includes(lower) || file > 7) {
                        return false;
                    }
                    const color = ch === ch.toUpperCase() ? 'w' : 'b';
                    this.board[rank][file] = { color, type: lower };
                    file += 1;
                }
            }
            if (file !== 8) {
                return false;
            }
        }
        this.turn = parts[1] === 'b' ? 'b' : 'w';
        const castleStr = parts[2] ?? '-';
        this.castling = {
            wK: castleStr.includes('K'),
            wQ: castleStr.includes('Q'),
            bK: castleStr.includes('k'),
            bQ: castleStr.includes('q')
        };
        const epStr = parts[3] ?? '-';
        this.enPassantTarget = epStr !== '-' ? this.parseSquare(epStr) : null;
        this.startFen = fen.trim();
        this.uciHistory = [];
        this.sanHistory = [];
        return true;
    }
    loadFromUciList(uciList, upToPly) {
        const savedFen = this.startFen;
        if (savedFen) {
            this.loadFromFen(savedFen);
        }
        else {
            this.reset();
        }
        const limit = upToPly !== undefined ? Math.min(uciList.length, Math.max(0, upToPly)) : uciList.length;
        let lastApplied = null;
        for (let i = 0; i < limit; i++) {
            const applied = this.makeUciMove(uciList[i]);
            if (!applied) {
                break;
            }
            lastApplied = applied;
        }
        return lastApplied;
    }
    getKingSquare(color) {
        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const p = this.board[r][f];
                if (p && p.color === color && p.type === 'k') {
                    return { file: f, rank: r };
                }
            }
        }
        return null;
    }
    isInCheck(color) {
        const king = this.getKingSquare(color);
        if (!king) {
            return false;
        }
        const opponent = color === 'w' ? 'b' : 'w';
        return this.moveGenerator.isSquareAttacked(this.board, king.file, king.rank, opponent);
    }
    getLegalMovesForSquare(file, rank) {
        const piece = this.getPiece(file, rank);
        if (!piece || piece.color !== this.turn) {
            return [];
        }
        return this.getAllLegalMoves(this.turn).filter(m => m.from.file === file && m.from.rank === rank);
    }
    getAllLegalMoves(color = this.turn) {
        const pseudo = this.moveGenerator.generatePseudoMoves(this.board, color, this.castling, this.enPassantTarget, this.isInCheck(color));
        const legal = [];
        for (const move of pseudo) {
            const snapshot = this.saveSnapshot();
            this.applyMoveRaw(move);
            const safe = !this.isInCheck(color);
            this.restoreSnapshot(snapshot);
            if (safe) {
                legal.push(move);
            }
        }
        return legal;
    }
    makeMove(move) {
        const legal = this.getLegalMovesForSquare(move.from.file, move.from.rank);
        const matched = legal.find(m => m.to.file === move.to.file &&
            m.to.rank === move.to.rank &&
            (m.promotion ?? undefined) === (move.promotion ?? undefined));
        if (!matched) {
            return false;
        }
        this.commitLegalMove(matched);
        return true;
    }
    makeUciMove(uci) {
        const trimmed = uci.trim();
        if (trimmed.length < 4) {
            return null;
        }
        const from = this.parseSquare(trimmed.slice(0, 2));
        const to = this.parseSquare(trimmed.slice(2, 4));
        if (!from || !to) {
            return null;
        }
        const promoChar = trimmed.length >= 5 ? trimmed[4].toLowerCase() : undefined;
        const legal = this.getLegalMovesForSquare(from.file, from.rank);
        const matched = legal.find(m => m.to.file === to.file &&
            m.to.rank === to.rank &&
            (m.promotion ?? undefined) === promoChar);
        if (!matched) {
            return null;
        }
        this.commitLegalMove(matched);
        return matched;
    }
    getOutcome() {
        const moves = this.getAllLegalMoves(this.turn);
        if (moves.length === 0) {
            if (this.isInCheck(this.turn)) {
                return { status: 'CHECKMATE', winner: this.turn === 'w' ? 'b' : 'w' };
            }
            return { status: 'STALEMATE' };
        }
        if (this.isInsufficientMaterial()) {
            return { status: 'DRAW_INSUFFICIENT' };
        }
        return { status: 'PLAYING' };
    }
    moveToUci(move) {
        const files = 'abcdefgh';
        const fromStr = `${files[move.from.file]}${move.from.rank + 1}`;
        const toStr = `${files[move.to.file]}${move.to.rank + 1}`;
        return `${fromStr}${toStr}${move.promotion ?? ''}`;
    }
    parseUciToSquares(uci) {
        if (uci.length < 4) {
            return null;
        }
        const from = this.parseSquare(uci.slice(0, 2));
        const to = this.parseSquare(uci.slice(2, 4));
        if (!from || !to) {
            return null;
        }
        return { from, to };
    }
    commitLegalMove(move) {
        const movingPiece = this.getPiece(move.from.file, move.from.rank);
        const uci = this.moveToUci(move);
        const sanBase = this.sanFormatter.formatMove(move, movingPiece, this.getAllLegalMoves(this.turn), (f, r) => this.getPiece(f, r), uci);
        this.applyMoveRaw(move);
        const nextMovesCount = this.getAllLegalMoves(this.turn).length;
        const suffix = this.sanFormatter.getCheckSuffix(nextMovesCount, this.isInCheck(this.turn));
        this.uciHistory.push(uci);
        this.sanHistory.push(`${sanBase}${suffix}`);
    }
    parseSquare(text) {
        if (text.length !== 2) {
            return null;
        }
        const file = text.charCodeAt(0) - 97;
        const rank = text.charCodeAt(1) - 49;
        if (file < 0 || file > 7 || rank < 0 || rank > 7) {
            return null;
        }
        return { file, rank };
    }
    isInsufficientMaterial() {
        const pieces = [];
        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const p = this.board[r][f];
                if (p) {
                    pieces.push(p);
                }
            }
        }
        if (pieces.length === 2) {
            return true;
        }
        if (pieces.length === 3) {
            return pieces.some(p => p.type === 'b' || p.type === 'n');
        }
        return false;
    }
    applyMoveRaw(move) {
        const moving = this.board[move.from.rank][move.from.file];
        if (!moving) {
            return;
        }
        this.board[move.from.rank][move.from.file] = null;
        if (move.isEnPassant) {
            this.board[move.from.rank][move.to.file] = null;
        }
        if (move.isCastleKing) {
            const rook = this.board[move.from.rank][7];
            this.board[move.from.rank][7] = null;
            this.board[move.from.rank][5] = rook;
        }
        else if (move.isCastleQueen) {
            const rook = this.board[move.from.rank][0];
            this.board[move.from.rank][0] = null;
            this.board[move.from.rank][3] = rook;
        }
        this.board[move.to.rank][move.to.file] = move.promotion
            ? { color: moving.color, type: move.promotion }
            : moving;
        if (moving.type === 'k') {
            if (moving.color === 'w') {
                this.castling.wK = false;
                this.castling.wQ = false;
            }
            else {
                this.castling.bK = false;
                this.castling.bQ = false;
            }
        }
        if (moving.type === 'r') {
            if (moving.color === 'w' && move.from.rank === 0 && move.from.file === 0)
                this.castling.wQ = false;
            if (moving.color === 'w' && move.from.rank === 0 && move.from.file === 7)
                this.castling.wK = false;
            if (moving.color === 'b' && move.from.rank === 7 && move.from.file === 0)
                this.castling.bQ = false;
            if (moving.color === 'b' && move.from.rank === 7 && move.from.file === 7)
                this.castling.bK = false;
        }
        if (move.to.rank === 0 && move.to.file === 0)
            this.castling.wQ = false;
        if (move.to.rank === 0 && move.to.file === 7)
            this.castling.wK = false;
        if (move.to.rank === 7 && move.to.file === 0)
            this.castling.bQ = false;
        if (move.to.rank === 7 && move.to.file === 7)
            this.castling.bK = false;
        if (moving.type === 'p' && Math.abs(move.to.rank - move.from.rank) === 2) {
            this.enPassantTarget = {
                file: move.from.file,
                rank: (move.from.rank + move.to.rank) / 2
            };
        }
        else {
            this.enPassantTarget = null;
        }
        this.turn = this.turn === 'w' ? 'b' : 'w';
    }
    saveSnapshot() {
        return {
            board: this.board.map(row => row.map(cell => (cell ? { ...cell } : null))),
            turn: this.turn,
            castling: { ...this.castling },
            enPassant: this.enPassantTarget ? { ...this.enPassantTarget } : null
        };
    }
    restoreSnapshot(snap) {
        this.board = snap.board;
        this.turn = snap.turn;
        this.castling = snap.castling;
        this.enPassantTarget = snap.enPassant;
    }
}
//# sourceMappingURL=ChessRules.js.map