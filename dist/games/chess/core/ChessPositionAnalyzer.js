import { ChessRules } from './ChessRules.js';
export class ChessPositionAnalyzer {
    constructor(client) {
        this.abortController = null;
        this.generation = 0;
        this.client = client;
    }
    cancel() {
        this.generation += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
    }
    async analyze(uciMoves) {
        this.cancel();
        const gen = this.generation;
        const res = await this.client.analyzePosition(uciMoves, 3, this.abortController?.signal);
        if (gen !== this.generation) {
            return { cancelled: true, lines: [] };
        }
        if (!res.ok) {
            return {
                cancelled: res.error === 'ABORTED',
                lines: [],
                error: res.error
            };
        }
        const lines = res.lines.map((raw, idx) => this.formatLine(uciMoves, raw.rank ?? idx + 1, raw.scoreCp, raw.mateIn, raw.bestMove, raw.pv));
        return { cancelled: false, lines };
    }
    formatLine(baseUci, rank, scoreCp, mateIn, bestMoveUci, pvUci) {
        const temp = new ChessRules();
        temp.loadFromUciList(baseUci);
        const sideSign = temp.getTurn() === 'w' ? 1 : -1;
        const startPly = temp.getUciHistory().length;
        const pvSan = [];
        for (let i = 0; i < pvUci.length; i++) {
            const ply = startPly + i;
            const moveNum = Math.floor(ply / 2) + 1;
            const isWhite = ply % 2 === 0;
            const applied = temp.makeUciMove(pvUci[i]);
            if (!applied) {
                break;
            }
            const sanList = temp.getSanHistory();
            const san = sanList[sanList.length - 1] ?? pvUci[i];
            if (isWhite) {
                pvSan.push(`${moveNum}. ${san}`);
            }
            else if (i === 0) {
                pvSan.push(`${moveNum}... ${san}`);
            }
            else {
                pvSan.push(san);
            }
        }
        const whiteCp = scoreCp * sideSign;
        const whiteMate = mateIn * sideSign;
        let scoreLabel = '0.0';
        if (whiteMate !== 0) {
            scoreLabel = whiteMate > 0 ? `#${whiteMate}` : `-#${Math.abs(whiteMate)}`;
        }
        else {
            const pawns = whiteCp / 100;
            const sign = pawns > 0 ? '+' : '';
            scoreLabel = `${sign}${pawns.toFixed(1)}`;
        }
        return {
            rank,
            scoreCp: whiteCp,
            mateIn: whiteMate,
            bestMoveUci,
            pvUci,
            pvSan,
            scoreLabel
        };
    }
}
//# sourceMappingURL=ChessPositionAnalyzer.js.map