import { ChessEngineClient } from './ChessEngineClient.js';
import { ChessRules } from './ChessRules.js';
import { EngineAnalysisLine } from './Types.js';

export class ChessPositionAnalyzer {
  private client: ChessEngineClient;
  private abortController: AbortController | null = null;
  private generation: number = 0;

  constructor(client: ChessEngineClient) {
    this.client = client;
  }

  public cancel(): void {
    this.generation += 1;
    this.abortController?.abort();
    this.abortController = new AbortController();
  }

  public async analyze(uciMoves: string[]): Promise<{
    cancelled: boolean;
    lines: EngineAnalysisLine[];
    error?: string;
  }> {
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
    const lines = res.lines.map((raw, idx) =>
      this.formatLine(uciMoves, raw.rank ?? idx + 1, raw.scoreCp, raw.mateIn, raw.bestMove, raw.pv)
    );
    return { cancelled: false, lines };
  }

  private formatLine(
    baseUci: string[],
    rank: number,
    scoreCp: number,
    mateIn: number,
    bestMoveUci: string,
    pvUci: string[]
  ): EngineAnalysisLine {
    const temp = new ChessRules();
    temp.loadFromUciList(baseUci);
    const sideSign = temp.getTurn() === 'w' ? 1 : -1;
    const startPly = temp.getUciHistory().length;
    const pvSan: string[] = [];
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
      } else if (i === 0) {
        pvSan.push(`${moveNum}... ${san}`);
      } else {
        pvSan.push(san);
      }
    }
    const whiteCp = scoreCp * sideSign;
    const whiteMate = mateIn * sideSign;
    let scoreLabel = '0.0';
    if (whiteMate !== 0) {
      scoreLabel = whiteMate > 0 ? `#${whiteMate}` : `-#${Math.abs(whiteMate)}`;
    } else {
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
