import { ChessRules } from '../core/ChessRules.js';
export class ChessAnalysisController {
    constructor(client, callbacks) {
        this.abortController = null;
        this.generation = 0;
        this.enabled = false;
        this.hintArrows = [];
        this.client = client;
        this.callbacks = callbacks;
    }
    togglePuzzleSolution(rules, navigator, solutionPvUci) {
        this.enabled = !this.enabled;
        this.callbacks.onSyncUi();
        if (!this.enabled) {
            this.cancel();
            this.hintArrows = [];
            this.callbacks.onAnalysisClear();
            return;
        }
        const wrongUci = navigator.getNextMainlineUci();
        const bestUci = solutionPvUci[0] ?? null;
        const tempWrong = rules.clonePosition();
        const wrongSan = wrongUci && tempWrong.makeUciMove(wrongUci)
            ? (tempWrong.getSanHistory().slice(-1)[0] ?? wrongUci)
            : wrongUci;
        const tempBest = rules.clonePosition();
        const startPly = tempBest.getUciHistory().length;
        const pvSan = [];
        for (let i = 0; i < solutionPvUci.length; i++) {
            const ply = startPly + i;
            const moveNum = Math.floor(ply / 2) + 1;
            const isWhite = tempBest.getTurn() === 'w';
            if (!tempBest.makeUciMove(solutionPvUci[i])) {
                break;
            }
            const san = tempBest.getSanHistory().slice(-1)[0] ?? solutionPvUci[i];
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
        const bestSan = pvSan[0]?.replace(/^\d+\.+\s*/, '') ?? bestUci;
        this.hintArrows = this.buildComparisonArrows(rules, bestUci, wrongUci);
        const lines = bestUci
            ? [
                {
                    rank: 1,
                    scoreCp: 1000,
                    mateIn: 0,
                    bestMoveUci: bestUci,
                    pvUci: solutionPvUci,
                    pvSan,
                    scoreLabel: 'Решение'
                }
            ]
            : [];
        this.callbacks.onAnalysisResult(lines, wrongSan, bestSan, null, undefined);
    }
    isEnabled() {
        return this.enabled;
    }
    getHintArrows() {
        return this.hintArrows;
    }
    clearArrows() {
        this.hintArrows = [];
    }
    setSingleHint(arrow) {
        this.hintArrows = [arrow];
    }
    cancel() {
        this.generation += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
    }
    reset() {
        this.cancel();
        this.hintArrows = [];
        this.enabled = false;
        this.callbacks.onAnalysisClear();
    }
    enableAndStart(rules, navigator, scorer, currentLevel) {
        this.enabled = true;
        this.callbacks.onSyncUi();
        this.startBatchGrading(navigator, scorer, currentLevel);
        void this.refresh(rules, navigator, scorer);
    }
    toggle(rules, navigator, scorer, currentLevel) {
        this.enabled = !this.enabled;
        this.callbacks.onSyncUi();
        if (this.enabled) {
            this.startBatchGrading(navigator, scorer, currentLevel);
            void this.refresh(rules, navigator, scorer);
        }
        else {
            this.cancel();
            this.hintArrows = [];
            this.callbacks.onAnalysisClear();
        }
    }
    getCurrentHighlightedQuality(navigator, scorer) {
        if (!this.enabled) {
            return null;
        }
        const ply = navigator.getCurrentMainlinePly();
        if (ply === null || ply <= 0) {
            return null;
        }
        return scorer.getEvalForPly(ply)?.quality ?? null;
    }
    async refresh(rules, navigator, scorer) {
        if (!this.enabled) {
            this.hintArrows = [];
            this.callbacks.onAnalysisClear();
            return;
        }
        const currentUci = navigator.getCurrentLineUci();
        const historyNextUci = navigator.getNextMainlineUci();
        const historySan = historyNextUci ? this.formatSingleMoveSan(currentUci, historyNextUci) : null;
        const ply = navigator.getCurrentMainlinePly();
        const playedEval = ply !== null && ply > 0 ? scorer.getEvalForPly(ply) : undefined;
        const playedSan = navigator.getCurrentMoveSan();
        this.hintArrows = this.buildComparisonArrows(rules, null, historyNextUci);
        this.callbacks.onAnalysisLoading(historySan, playedSan, playedEval);
        this.cancel();
        const gen = this.generation;
        const res = await this.client.analyzePosition(currentUci, 3, this.abortController?.signal);
        if (gen !== this.generation || res.error === 'ABORTED' || !this.enabled) {
            return;
        }
        const lines = res.lines.map((raw, idx) => this.formatLine(currentUci, raw.rank ?? idx + 1, raw.scoreCp, raw.mateIn, raw.bestMove, raw.pv));
        const bestMoveUci = lines[0]?.bestMoveUci ?? null;
        const bestSan = bestMoveUci ? this.formatSingleMoveSan(currentUci, bestMoveUci) : null;
        const latestPly = navigator.getCurrentMainlinePly();
        const latestEval = latestPly !== null && latestPly > 0 ? scorer.getEvalForPly(latestPly) : undefined;
        const latestPlayedSan = navigator.getCurrentMoveSan();
        this.hintArrows = this.buildComparisonArrows(rules, bestMoveUci, historyNextUci);
        this.callbacks.onAnalysisResult(lines, historySan, bestSan, latestPlayedSan, latestEval, res.error);
    }
    startBatchGrading(navigator, scorer, currentLevel) {
        const mainlineUci = navigator.getMainlineUci();
        if (mainlineUci.length === 0) {
            return;
        }
        const evalLevel = Math.max(1, currentLevel);
        void scorer.evaluateAllPlies(mainlineUci, evalLevel, () => this.enabled, () => {
            this.callbacks.onSyncUi();
            if (this.enabled) {
                this.syncCurrentMoveLegendOnly(navigator, scorer);
            }
        });
    }
    syncCurrentMoveLegendOnly(navigator, scorer) {
        const ply = navigator.getCurrentMainlinePly();
        if (ply === null || ply <= 0) {
            return;
        }
        const evalEntry = scorer.getEvalForPly(ply);
        if (!evalEntry) {
            return;
        }
        const currentUci = navigator.getCurrentLineUci();
        const historyNextUci = navigator.getNextMainlineUci();
        const historySan = historyNextUci ? this.formatSingleMoveSan(currentUci, historyNextUci) : null;
        const playedSan = navigator.getCurrentMoveSan();
        const bestArrow = this.hintArrows.find(a => a.kind === 'BEST');
        const bestSan = bestArrow
            ? this.formatSingleMoveSan(currentUci, `${'abcdefgh'[bestArrow.from.file]}${bestArrow.from.rank + 1}${'abcdefgh'[bestArrow.to.file]}${bestArrow.to.rank + 1}`)
            : null;
        if (bestSan) {
            this.callbacks.onAnalysisResult([], historySan, bestSan, playedSan, evalEntry);
        }
    }
    buildComparisonArrows(rules, bestUci, historyUci) {
        const arrows = [];
        if (historyUci && historyUci !== bestUci) {
            const histSq = rules.parseUciToSquares(historyUci);
            if (histSq) {
                arrows.push({ from: histSq.from, to: histSq.to, kind: 'HISTORY' });
            }
        }
        if (bestUci) {
            const bestSq = rules.parseUciToSquares(bestUci);
            if (bestSq) {
                arrows.push({ from: bestSq.from, to: bestSq.to, kind: 'BEST' });
            }
        }
        return arrows;
    }
    formatSingleMoveSan(baseUci, moveUci) {
        const temp = new ChessRules();
        temp.loadFromUciList(baseUci);
        if (!temp.makeUciMove(moveUci)) {
            return moveUci;
        }
        const sanList = temp.getSanHistory();
        return sanList[sanList.length - 1] ?? moveUci;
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
//# sourceMappingURL=ChessAnalysisController.js.map