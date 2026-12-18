export class ChessRules {
    constructor() {
        this.board = [];
        this.turn = 'w';
        this.castling = { wK: true, wQ: true, bK: true, bQ: true };
        this.enPassantTarget = null;
        this.uciHistory = [];
        this.sanHistory = [];
        this.reset();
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
    loadFromUciList(uciList, upToPly) {
        this.reset();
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
        return this.isSquareAttacked(king.file, king.rank, opponent);
    }
    isSquareAttacked(file, rank, byColor) {
        const pawnDir = byColor === 'w' ? -1 : 1;
        const pawnRank = rank + pawnDir;
        if (pawnRank >= 0 && pawnRank <= 7) {
            for (const df of [-1, 1]) {
                const pf = file + df;
                if (pf >= 0 && pf <= 7) {
                    const p = this.board[pawnRank][pf];
                    if (p && p.color === byColor && p.type === 'p') {
                        return true;
                    }
                }
            }
        }
        const knightOffsets = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (const [df, dr] of knightOffsets) {
            const nf = file + df;
            const nr = rank + dr;
            if (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
                const p = this.board[nr][nf];
                if (p && p.color === byColor && p.type === 'n') {
                    return true;
                }
            }
        }
        for (let dr = -1; dr <= 1; dr++) {
            for (let df = -1; df <= 1; df++) {
                if (df === 0 && dr === 0) {
                    continue;
                }
                const kf = file + df;
                const kr = rank + dr;
                if (kf >= 0 && kf <= 7 && kr >= 0 && kr <= 7) {
                    const p = this.board[kr][kf];
                    if (p && p.color === byColor && p.type === 'k') {
                        return true;
                    }
                }
            }
        }
        const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [df, dr] of orthoDirs) {
            let cf = file + df;
            let cr = rank + dr;
            while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
                const p = this.board[cr][cf];
                if (p) {
                    if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
                        return true;
                    }
                    break;
                }
                cf += df;
                cr += dr;
            }
        }
        const diagDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [df, dr] of diagDirs) {
            let cf = file + df;
            let cr = rank + dr;
            while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
                const p = this.board[cr][cf];
                if (p) {
                    if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
                        return true;
                    }
                    break;
                }
                cf += df;
                cr += dr;
            }
        }
        return false;
    }
    getLegalMovesForSquare(file, rank) {
        const piece = this.getPiece(file, rank);
        if (!piece || piece.color !== this.turn) {
            return [];
        }
        return this.getAllLegalMoves(this.turn).filter(m => m.from.file === file && m.from.rank === rank);
    }
    getAllLegalMoves(color = this.turn) {
        const pseudo = this.generatePseudoMoves(color);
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
        const san = this.formatSanMove(matched);
        this.applyMoveRaw(matched);
        const suffix = this.computeCheckSuffix();
        this.uciHistory.push(this.moveToUci(matched));
        this.sanHistory.push(`${san}${suffix}`);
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
        const san = this.formatSanMove(matched);
        this.applyMoveRaw(matched);
        const suffix = this.computeCheckSuffix();
        this.uciHistory.push(this.moveToUci(matched));
        this.sanHistory.push(`${san}${suffix}`);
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
    formatSanMove(move) {
        if (move.isCastleKing) {
            return 'O-O';
        }
        if (move.isCastleQueen) {
            return 'O-O-O';
        }
        const files = 'abcdefgh';
        const piece = this.getPiece(move.from.file, move.from.rank);
        if (!piece) {
            return this.moveToUci(move);
        }
        const dest = `${files[move.to.file]}${move.to.rank + 1}`;
        const isCapture = Boolean(move.captured || move.isEnPassant);
        if (piece.type === 'p') {
            const prefix = isCapture ? `${files[move.from.file]}x` : '';
            const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
            return `${prefix}${dest}${promo}`;
        }
        const letter = piece.type.toUpperCase();
        const peers = this.getAllLegalMoves(piece.color).filter(other => {
            if (other.from.file === move.from.file && other.from.rank === move.from.rank) {
                return false;
            }
            if (other.to.file !== move.to.file || other.to.rank !== move.to.rank) {
                return false;
            }
            const otherPiece = this.getPiece(other.from.file, other.from.rank);
            return otherPiece?.type === piece.type;
        });
        let disambig = '';
        if (peers.length > 0) {
            const sameFile = peers.some(p => p.from.file === move.from.file);
            const sameRank = peers.some(p => p.from.rank === move.from.rank);
            if (!sameFile) {
                disambig = files[move.from.file];
            }
            else if (!sameRank) {
                disambig = (move.from.rank + 1).toString();
            }
            else {
                disambig = `${files[move.from.file]}${move.from.rank + 1}`;
            }
        }
        return `${letter}${disambig}${isCapture ? 'x' : ''}${dest}`;
    }
    computeCheckSuffix() {
        const moves = this.getAllLegalMoves(this.turn);
        const inCheck = this.isInCheck(this.turn);
        if (moves.length === 0 && inCheck) {
            return '#';
        }
        if (inCheck) {
            return '+';
        }
        return '';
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
    generatePseudoMoves(color) {
        const moves = [];
        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const p = this.board[r][f];
                if (!p || p.color !== color) {
                    continue;
                }
                const from = { file: f, rank: r };
                if (p.type === 'p') {
                    this.addPawnMoves(from, color, moves);
                }
                else if (p.type === 'n') {
                    this.addStepMoves(from, color, [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], moves);
                }
                else if (p.type === 'b') {
                    this.addSlideMoves(from, color, [[1, 1], [1, -1], [-1, 1], [-1, -1]], moves);
                }
                else if (p.type === 'r') {
                    this.addSlideMoves(from, color, [[1, 0], [-1, 0], [0, 1], [0, -1]], moves);
                }
                else if (p.type === 'q') {
                    this.addSlideMoves(from, color, [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], moves);
                }
                else if (p.type === 'k') {
                    this.addKingMoves(from, color, moves);
                }
            }
        }
        return moves;
    }
    addPawnMoves(from, color, out) {
        const dir = color === 'w' ? 1 : -1;
        const startRank = color === 'w' ? 1 : 6;
        const promoRank = color === 'w' ? 7 : 0;
        const promos = ['q', 'r', 'b', 'n'];
        const oneRank = from.rank + dir;
        if (oneRank >= 0 && oneRank <= 7 && !this.board[oneRank][from.file]) {
            if (oneRank === promoRank) {
                promos.forEach(p => out.push({ from, to: { file: from.file, rank: oneRank }, promotion: p }));
            }
            else {
                out.push({ from, to: { file: from.file, rank: oneRank } });
                const twoRank = from.rank + dir * 2;
                if (from.rank === startRank && !this.board[twoRank][from.file]) {
                    out.push({ from, to: { file: from.file, rank: twoRank } });
                }
            }
        }
        for (const df of [-1, 1]) {
            const tf = from.file + df;
            if (tf < 0 || tf > 7 || oneRank < 0 || oneRank > 7) {
                continue;
            }
            const target = this.board[oneRank][tf];
            if (target && target.color !== color) {
                if (oneRank === promoRank) {
                    promos.forEach(p => out.push({ from, to: { file: tf, rank: oneRank }, promotion: p, captured: target }));
                }
                else {
                    out.push({ from, to: { file: tf, rank: oneRank }, captured: target });
                }
            }
            else if (this.enPassantTarget &&
                this.enPassantTarget.file === tf &&
                this.enPassantTarget.rank === oneRank) {
                const epPawn = this.board[from.rank][tf] ?? undefined;
                out.push({
                    from,
                    to: { file: tf, rank: oneRank },
                    isEnPassant: true,
                    captured: epPawn
                });
            }
        }
    }
    addStepMoves(from, color, offsets, out) {
        for (const [df, dr] of offsets) {
            const tf = from.file + df;
            const tr = from.rank + dr;
            if (tf < 0 || tf > 7 || tr < 0 || tr > 7) {
                continue;
            }
            const target = this.board[tr][tf];
            if (!target || target.color !== color) {
                out.push({ from, to: { file: tf, rank: tr }, captured: target ?? undefined });
            }
        }
    }
    addSlideMoves(from, color, dirs, out) {
        for (const [df, dr] of dirs) {
            let tf = from.file + df;
            let tr = from.rank + dr;
            while (tf >= 0 && tf <= 7 && tr >= 0 && tr <= 7) {
                const target = this.board[tr][tf];
                if (!target) {
                    out.push({ from, to: { file: tf, rank: tr } });
                }
                else {
                    if (target.color !== color) {
                        out.push({ from, to: { file: tf, rank: tr }, captured: target });
                    }
                    break;
                }
                tf += df;
                tr += dr;
            }
        }
    }
    addKingMoves(from, color, out) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let df = -1; df <= 1; df++) {
                if (df === 0 && dr === 0) {
                    continue;
                }
                const tf = from.file + df;
                const tr = from.rank + dr;
                if (tf < 0 || tf > 7 || tr < 0 || tr > 7) {
                    continue;
                }
                const target = this.board[tr][tf];
                if (!target || target.color !== color) {
                    out.push({ from, to: { file: tf, rank: tr }, captured: target ?? undefined });
                }
            }
        }
        const opponent = color === 'w' ? 'b' : 'w';
        const homeRank = color === 'w' ? 0 : 7;
        if (from.file !== 4 || from.rank !== homeRank || this.isInCheck(color)) {
            return;
        }
        const canKingSide = color === 'w' ? this.castling.wK : this.castling.bK;
        if (canKingSide &&
            !this.board[homeRank][5] &&
            !this.board[homeRank][6] &&
            !this.isSquareAttacked(5, homeRank, opponent) &&
            !this.isSquareAttacked(6, homeRank, opponent)) {
            out.push({ from, to: { file: 6, rank: homeRank }, isCastleKing: true });
        }
        const canQueenSide = color === 'w' ? this.castling.wQ : this.castling.bQ;
        if (canQueenSide &&
            !this.board[homeRank][3] &&
            !this.board[homeRank][2] &&
            !this.board[homeRank][1] &&
            !this.isSquareAttacked(3, homeRank, opponent) &&
            !this.isSquareAttacked(2, homeRank, opponent)) {
            out.push({ from, to: { file: 2, rank: homeRank }, isCastleQueen: true });
        }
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