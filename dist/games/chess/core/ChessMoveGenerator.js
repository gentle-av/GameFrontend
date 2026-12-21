export class ChessMoveGenerator {
    isSquareAttacked(board, file, rank, byColor) {
        const pawnDir = byColor === 'w' ? -1 : 1;
        const pawnRank = rank + pawnDir;
        if (pawnRank >= 0 && pawnRank <= 7) {
            for (const df of [-1, 1]) {
                const pf = file + df;
                if (pf >= 0 && pf <= 7) {
                    const p = board[pawnRank][pf];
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
                const p = board[nr][nf];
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
                    const p = board[kr][kf];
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
                const p = board[cr][cf];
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
                const p = board[cr][cf];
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
    generatePseudoMoves(board, color, castling, enPassantTarget, isKingInCheck) {
        const moves = [];
        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const p = board[r][f];
                if (!p || p.color !== color) {
                    continue;
                }
                const from = { file: f, rank: r };
                if (p.type === 'p') {
                    this.addPawnMoves(board, from, color, enPassantTarget, moves);
                }
                else if (p.type === 'n') {
                    this.addStepMoves(board, from, color, [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], moves);
                }
                else if (p.type === 'b') {
                    this.addSlideMoves(board, from, color, [[1, 1], [1, -1], [-1, 1], [-1, -1]], moves);
                }
                else if (p.type === 'r') {
                    this.addSlideMoves(board, from, color, [[1, 0], [-1, 0], [0, 1], [0, -1]], moves);
                }
                else if (p.type === 'q') {
                    this.addSlideMoves(board, from, color, [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], moves);
                }
                else if (p.type === 'k') {
                    this.addKingMoves(board, from, color, castling, isKingInCheck, moves);
                }
            }
        }
        return moves;
    }
    addPawnMoves(board, from, color, enPassantTarget, out) {
        const dir = color === 'w' ? 1 : -1;
        const startRank = color === 'w' ? 1 : 6;
        const promoRank = color === 'w' ? 7 : 0;
        const promos = ['q', 'r', 'b', 'n'];
        const oneRank = from.rank + dir;
        if (oneRank >= 0 && oneRank <= 7 && !board[oneRank][from.file]) {
            if (oneRank === promoRank) {
                promos.forEach(p => out.push({ from, to: { file: from.file, rank: oneRank }, promotion: p }));
            }
            else {
                out.push({ from, to: { file: from.file, rank: oneRank } });
                const twoRank = from.rank + dir * 2;
                if (from.rank === startRank && !board[twoRank][from.file]) {
                    out.push({ from, to: { file: from.file, rank: twoRank } });
                }
            }
        }
        for (const df of [-1, 1]) {
            const tf = from.file + df;
            if (tf < 0 || tf > 7 || oneRank < 0 || oneRank > 7) {
                continue;
            }
            const target = board[oneRank][tf];
            if (target && target.color !== color) {
                if (oneRank === promoRank) {
                    promos.forEach(p => out.push({ from, to: { file: tf, rank: oneRank }, promotion: p, captured: target }));
                }
                else {
                    out.push({ from, to: { file: tf, rank: oneRank }, captured: target });
                }
            }
            else if (enPassantTarget &&
                enPassantTarget.file === tf &&
                enPassantTarget.rank === oneRank) {
                const epPawn = board[from.rank][tf] ?? undefined;
                out.push({
                    from,
                    to: { file: tf, rank: oneRank },
                    isEnPassant: true,
                    captured: epPawn
                });
            }
        }
    }
    addStepMoves(board, from, color, offsets, out) {
        for (const [df, dr] of offsets) {
            const tf = from.file + df;
            const tr = from.rank + dr;
            if (tf < 0 || tf > 7 || tr < 0 || tr > 7) {
                continue;
            }
            const target = board[tr][tf];
            if (!target || target.color !== color) {
                out.push({ from, to: { file: tf, rank: tr }, captured: target ?? undefined });
            }
        }
    }
    addSlideMoves(board, from, color, dirs, out) {
        for (const [df, dr] of dirs) {
            let tf = from.file + df;
            let tr = from.rank + dr;
            while (tf >= 0 && tf <= 7 && tr >= 0 && tr <= 7) {
                const target = board[tr][tf];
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
    addKingMoves(board, from, color, castling, isKingInCheck, out) {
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
                const target = board[tr][tf];
                if (!target || target.color !== color) {
                    out.push({ from, to: { file: tf, rank: tr }, captured: target ?? undefined });
                }
            }
        }
        const opponent = color === 'w' ? 'b' : 'w';
        const homeRank = color === 'w' ? 0 : 7;
        if (from.file !== 4 || from.rank !== homeRank || isKingInCheck) {
            return;
        }
        const canKingSide = color === 'w' ? castling.wK : castling.bK;
        if (canKingSide &&
            !board[homeRank][5] &&
            !board[homeRank][6] &&
            !this.isSquareAttacked(board, 5, homeRank, opponent) &&
            !this.isSquareAttacked(board, 6, homeRank, opponent)) {
            out.push({ from, to: { file: 6, rank: homeRank }, isCastleKing: true });
        }
        const canQueenSide = color === 'w' ? castling.wQ : castling.bQ;
        if (canQueenSide &&
            !board[homeRank][3] &&
            !board[homeRank][2] &&
            !board[homeRank][1] &&
            !this.isSquareAttacked(board, 3, homeRank, opponent) &&
            !this.isSquareAttacked(board, 2, homeRank, opponent)) {
            out.push({ from, to: { file: 2, rank: homeRank }, isCastleQueen: true });
        }
    }
}
//# sourceMappingURL=ChessMoveGenerator.js.map