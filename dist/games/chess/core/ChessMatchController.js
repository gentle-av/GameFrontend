import { ChessBoardSelection } from './ChessBoardSelection.js';
import { MAX_CHESS_LEVEL, TWO_PLAYERS_LEVEL } from './ChessLevels.js';
import { ChessMatchEvaluator } from './ChessMatchEvaluator.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPositionAnalyzer } from './ChessPositionAnalyzer.js';
import { ChessRules } from './ChessRules.js';
import { ChessSessionNavigator } from './ChessSessionNavigator.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';
import { ChessStatusFormatter } from './ChessStatusFormatter.js';
import { pickRandomChessPalette } from './ChessTheme.js';
export class ChessMatchController {
    constructor(renderer, animator, orientation, engine, engineClient, capturedView, callbacks) {
        this.rules = new ChessRules();
        this.navigator = new ChessSessionNavigator();
        this.selection = new ChessBoardSelection();
        this.evaluator = new ChessMatchEvaluator();
        this.statusFormatter = new ChessStatusFormatter();
        this.palette = pickRandomChessPalette();
        this.lastMove = null;
        this.hintArrows = [];
        this.engineAnalysisEnabled = false;
        this.currentLevel = 1;
        this.finished = false;
        this.isPaused = false;
        this.rafId = null;
        this.renderer = renderer;
        this.animator = animator;
        this.orientation = orientation;
        this.engine = engine;
        this.capturedView = capturedView;
        this.analyzer = new ChessPositionAnalyzer(engineClient);
        this.tracker = new ChessSessionTracker(engineClient);
        this.callbacks = callbacks;
        this.scorer = new ChessMoveScorer(engineClient, () => {
            this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
            this.callbacks.onSyncUi();
        });
    }
    isTwoPlayers() {
        return this.currentLevel === TWO_PLAYERS_LEVEL;
    }
    isFinished() {
        return this.finished;
    }
    hasMoves() {
        return this.rules.getUciHistory().length > 0;
    }
    renderCaptured() {
        this.capturedView.render(this.rules, this.orientation.isFlipped(), this.palette);
    }
    isEngineAnalysisEnabled() {
        return this.engineAnalysisEnabled;
    }
    setPaused(paused) {
        this.isPaused = paused;
    }
    stop() {
        this.orientation.cancelScheduledFlip();
        this.engine.cancelPending();
        this.analyzer.cancel();
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }
    clearTransient(keepEngineAnalysis = false) {
        this.orientation.cancelScheduledFlip();
        this.engine.cancelPending();
        this.analyzer.cancel();
        this.hintArrows = [];
        this.selection.clear();
        this.callbacks.onShowPromotion(false);
        if (!keepEngineAnalysis) {
            this.engineAnalysisEnabled = false;
            this.callbacks.onAnalysisClear();
        }
    }
    startNew(playerColor, selectedLevel, abandonCurrent = true) {
        this.clearTransient(false);
        this.currentLevel = selectedLevel;
        this.palette = pickRandomChessPalette(this.palette.id);
        this.rules.reset();
        this.navigator.reset();
        this.animator.reset();
        this.scorer.reset();
        this.lastMove = null;
        this.finished = false;
        this.orientation.setOrientation(this.isTwoPlayers() ? 'w' : playerColor);
        void this.tracker.beginNewSession(selectedLevel, playerColor, abandonCurrent && !this.navigator.isReplayMode());
        this.callbacks.onScoreChanged(0, null);
        this.callbacks.onSyncUi();
        this.renderCaptured();
        this.startLoop();
        if (this.isTwoPlayers()) {
            this.tracker.markTurnStart();
            this.callbacks.onStatus('Вдвоём • Ход Белых');
            return;
        }
        if (playerColor === 'b') {
            this.callbacks.onStatus('Ход бота...');
            void this.triggerBotMove(playerColor, selectedLevel);
        }
        else {
            this.tracker.markTurnStart();
            this.callbacks.onStatus('Ваш ход (Белые)');
        }
    }
    resumeSession(session, unlockedLevel) {
        this.clearTransient(false);
        this.palette = pickRandomChessPalette(this.palette.id);
        this.animator.reset();
        const playerColor = session.player_color === 'b' ? 'b' : 'w';
        const level = session.level === TWO_PLAYERS_LEVEL
            ? TWO_PLAYERS_LEVEL
            : Math.min(MAX_CHESS_LEVEL, Math.max(1, session.level));
        this.currentLevel = level;
        this.lastMove = this.navigator.restoreActiveSession(session, this.rules, this.animator);
        this.tracker.attachExistingSession(session.id, level, playerColor);
        this.scorer.restore(session.move_score ?? 0, session.move_evals ?? []);
        this.finished = false;
        this.orientation.setOrientation(this.isTwoPlayers() ? this.rules.getTurn() : playerColor);
        this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
        this.callbacks.onSyncUi();
        this.renderCaptured();
        this.startLoop();
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome, playerColor, level, unlockedLevel);
            return;
        }
        if (this.isTwoPlayers()) {
            this.tracker.markTurnStart();
            this.callbacks.onStatus(`Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true)}`);
            return;
        }
        if (this.rules.getTurn() !== playerColor) {
            this.callbacks.onStatus('Продолжение партии • Ход бота...');
            void this.triggerBotMove(playerColor, level, unlockedLevel);
        }
        else {
            this.tracker.markTurnStart();
            this.callbacks.onStatus(`Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false)}`);
        }
    }
    resign(playerColor, selectedLevel, unlockedLevel) {
        if (this.finished || this.navigator.isAnalysisOrReplay() || !this.hasMoves()) {
            return;
        }
        this.clearTransient(false);
        this.finished = true;
        const uciMoves = this.rules.getUciHistory();
        const movesCount = Math.ceil(uciMoves.length / 2);
        if (this.isTwoPlayers()) {
            const loserSide = this.rules.getTurn();
            const winnerLabel = loserSide === 'w' ? 'Чёрные' : 'Белые';
            const resultCode = loserSide === playerColor ? 'LOSS' : 'WIN';
            const score = Math.max(0, this.scorer.getScore());
            this.callbacks.onScoreChanged(score, null);
            this.callbacks.onStatus(`Сдача! Победили ${winnerLabel}`);
            this.callbacks.onSyncUi();
            void this.tracker.completeSession(resultCode, score, movesCount, uciMoves.join(' '), this.rules.getSanHistory().join(' '));
            return;
        }
        const score = Math.round(Math.max(0, this.scorer.getScore()) * 0.5);
        this.callbacks.onScoreChanged(score, null);
        this.callbacks.onStatus(`Вы сдались (за ходы: ${score})`);
        this.callbacks.onSyncUi();
        this.callbacks.onMatchFinished?.(score, unlockedLevel, movesCount);
        void this.tracker.completeSession('LOSS', score, movesCount, uciMoves.join(' '), this.rules.getSanHistory().join(' '));
    }
    toggleEngineAnalysis() {
        if (this.engine.isThinking()) {
            return;
        }
        this.engineAnalysisEnabled = !this.engineAnalysisEnabled;
        this.callbacks.onSyncUi();
        if (this.engineAnalysisEnabled) {
            this.startBatchMoveGrading();
            void this.refreshPositionAnalysis();
        }
        else {
            this.analyzer.cancel();
            this.hintArrows = [];
            this.callbacks.onAnalysisClear();
        }
    }
    toggleAnalysis(playerColor, selectedLevel) {
        this.clearTransient(false);
        const res = this.navigator.toggleAnalysis(this.rules, this.animator);
        if (!res) {
            return;
        }
        this.tracker.markTurnStart();
        if (res.entered) {
            this.engineAnalysisEnabled = true;
            this.callbacks.onStatus('Обдумывание: ходите за обе стороны');
            this.callbacks.onSyncUi();
            this.startBatchMoveGrading();
            void this.refreshPositionAnalysis();
            return;
        }
        this.lastMove = res.lastMove;
        if (this.isTwoPlayers() && !this.navigator.isReplayMode()) {
            this.orientation.setOrientation(this.rules.getTurn());
        }
        this.callbacks.onSyncUi();
        this.renderCaptured();
        if (this.navigator.isReplayMode()) {
            this.callbacks.onStatus('Повтор партии (выберите ход)');
        }
        else if (this.finished) {
            this.callbacks.onStatus('Партия завершена');
        }
        else if (this.isTwoPlayers()) {
            this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true));
        }
        else if (this.rules.getTurn() !== playerColor) {
            this.callbacks.onStatus('Бот думает...');
            void this.triggerBotMove(playerColor, selectedLevel);
        }
        else {
            this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false));
        }
    }
    playAnalysisUciMove(uciMove, playerColor, selectedLevel, unlockedLevel) {
        if (this.selection.isPromoting()) {
            return;
        }
        if (!this.navigator.isAnalysisMode()) {
            const entered = this.navigator.toggleAnalysis(this.rules, this.animator);
            if (!entered || !entered.entered) {
                return;
            }
            this.engineAnalysisEnabled = true;
        }
        const parsed = this.rules.parseUciToSquares(uciMove);
        if (!parsed) {
            return;
        }
        const promo = uciMove.length >= 5 ? uciMove[4].toLowerCase() : undefined;
        this.executeMove({ from: parsed.from, to: parsed.to, promotion: promo }, playerColor, selectedLevel, unlockedLevel);
    }
    handleBoardClick(clientX, clientY, playerColor, selectedLevel, unlockedLevel) {
        if (this.isPaused || this.engine.isThinking() || this.selection.isPromoting()) {
            return;
        }
        const twoPlayers = this.isTwoPlayers();
        if (!this.navigator.canPlayerMove(this.finished, this.rules.getTurn(), playerColor, twoPlayers)) {
            return;
        }
        const sq = this.renderer.getSquareFromClient(clientX, clientY, this.orientation.isFlipped());
        if (!sq) {
            return;
        }
        const allowedColor = this.navigator.isAnalysisMode() || twoPlayers ? this.rules.getTurn() : playerColor;
        const action = this.selection.selectSquare(this.rules, sq, allowedColor);
        if (action.type === 'PROMOTION_REQUIRED') {
            this.callbacks.onShowPromotion(true);
        }
        else if (action.type === 'MOVE') {
            this.executeMove(action.move, playerColor, selectedLevel, unlockedLevel);
        }
    }
    completePromotion(promo, playerColor, selectedLevel, unlockedLevel) {
        const move = this.selection.resolvePromotion(promo);
        this.callbacks.onShowPromotion(false);
        if (move) {
            this.executeMove(move, playerColor, selectedLevel, unlockedLevel);
        }
    }
    async requestHint(selectedLevel, prevStatus) {
        if (this.engine.isThinking() ||
            this.selection.isPromoting() ||
            this.rules.getOutcome().status !== 'PLAYING') {
            return;
        }
        this.tracker.markHintUsed();
        this.callbacks.onStatus('Анализ позиции...');
        const res = await this.engine.requestMove(Math.max(18, selectedLevel), this.rules.getUciHistory());
        if (res.cancelled) {
            return;
        }
        if (!res.move) {
            this.callbacks.onStatus(prevStatus);
            return;
        }
        const parsed = this.rules.parseUciToSquares(res.move);
        if (parsed) {
            this.hintArrows = [{ from: parsed.from, to: parsed.to, kind: 'BEST' }];
        }
        this.callbacks.onStatus(`Подсказка: ${res.move}`);
    }
    navigate(fn, playerColor) {
        const outcome = fn(this.rules, this.animator, this.lastMove, this.finished, playerColor, this.isTwoPlayers());
        if (!outcome.changed) {
            return;
        }
        this.orientation.cancelScheduledFlip();
        this.selection.clear();
        this.hintArrows = [];
        this.callbacks.onShowPromotion(false);
        this.lastMove = outcome.lastMove;
        if (this.isTwoPlayers() && !this.navigator.isAnalysisOrReplay() && !this.finished) {
            this.orientation.setOrientation(this.rules.getTurn());
        }
        this.callbacks.onSyncUi();
        this.renderCaptured();
        if (outcome.statusText !== null) {
            this.callbacks.onStatus(outcome.statusText);
        }
        if (this.engineAnalysisEnabled) {
            void this.refreshPositionAnalysis();
        }
    }
    loadReplay(item) {
        this.clearTransient(false);
        this.tracker.detach();
        this.scorer.reset();
        this.currentLevel =
            item.level === TWO_PLAYERS_LEVEL
                ? TWO_PLAYERS_LEVEL
                : Math.min(MAX_CHESS_LEVEL, Math.max(1, item.level));
        this.orientation.setOrientation(item.player_color === 'b' ? 'b' : 'w');
        this.finished = true;
        this.lastMove = this.navigator.loadReplay(item, this.rules, this.animator);
        this.callbacks.onScoreChanged(item.score, null);
        this.callbacks.onSyncUi();
        this.renderCaptured();
        this.startLoop();
        const label = this.isTwoPlayers() ? 'Вдвоём' : `Ур. ${item.level}`;
        this.callbacks.onStatus(`Повтор партии (${label})`);
    }
    startBatchMoveGrading() {
        const mainlineUci = this.navigator.getMainlineUci();
        if (mainlineUci.length === 0) {
            return;
        }
        const evalLevel = Math.max(1, this.currentLevel);
        void this.scorer.evaluateAllPlies(mainlineUci, evalLevel, () => this.engineAnalysisEnabled, () => {
            this.callbacks.onSyncUi();
            if (this.engineAnalysisEnabled) {
                this.syncCurrentMoveLegendOnly();
            }
        });
    }
    syncCurrentMoveLegendOnly() {
        const ply = this.navigator.getCurrentMainlinePly();
        if (ply === null || ply <= 0) {
            return;
        }
        const evalEntry = this.scorer.getEvalForPly(ply);
        if (!evalEntry) {
            return;
        }
        const currentUci = this.navigator.getCurrentLineUci();
        const historyNextUci = this.navigator.getNextMainlineUci();
        const historySan = historyNextUci ? this.formatSingleMoveSan(currentUci, historyNextUci) : null;
        const playedSan = this.navigator.getCurrentMoveSan();
        const bestArrow = this.hintArrows.find(a => a.kind === 'BEST');
        const bestSan = bestArrow
            ? this.formatSingleMoveSan(currentUci, `${'abcdefgh'[bestArrow.from.file]}${bestArrow.from.rank + 1}${'abcdefgh'[bestArrow.to.file]}${bestArrow.to.rank + 1}`)
            : null;
        if (bestSan) {
            this.callbacks.onAnalysisResult([], historySan, bestSan, playedSan, evalEntry);
        }
    }
    getCurrentHighlightedQuality() {
        if (!this.engineAnalysisEnabled) {
            return null;
        }
        const ply = this.navigator.getCurrentMainlinePly();
        if (ply === null || ply <= 0) {
            return null;
        }
        return this.scorer.getEvalForPly(ply)?.quality ?? null;
    }
    async refreshPositionAnalysis() {
        if (!this.engineAnalysisEnabled) {
            this.hintArrows = [];
            this.callbacks.onAnalysisClear();
            return;
        }
        const currentUci = this.navigator.getCurrentLineUci();
        const historyNextUci = this.navigator.getNextMainlineUci();
        const historySan = historyNextUci ? this.formatSingleMoveSan(currentUci, historyNextUci) : null;
        const ply = this.navigator.getCurrentMainlinePly();
        const playedEval = ply !== null && ply > 0 ? this.scorer.getEvalForPly(ply) : undefined;
        const playedSan = this.navigator.getCurrentMoveSan();
        this.hintArrows = this.buildComparisonArrows(null, historyNextUci);
        this.callbacks.onAnalysisLoading(historySan, playedSan, playedEval);
        const res = await this.analyzer.analyze(currentUci);
        if (res.cancelled || !this.engineAnalysisEnabled) {
            return;
        }
        const bestMoveUci = res.lines[0]?.bestMoveUci ?? null;
        const bestSan = bestMoveUci ? this.formatSingleMoveSan(currentUci, bestMoveUci) : null;
        const latestPly = this.navigator.getCurrentMainlinePly();
        const latestEval = latestPly !== null && latestPly > 0 ? this.scorer.getEvalForPly(latestPly) : undefined;
        const latestPlayedSan = this.navigator.getCurrentMoveSan();
        this.hintArrows = this.buildComparisonArrows(bestMoveUci, historyNextUci);
        this.callbacks.onAnalysisResult(res.lines, historySan, bestSan, latestPlayedSan, latestEval, res.error);
    }
    buildComparisonArrows(bestUci, historyUci) {
        const arrows = [];
        if (historyUci && historyUci !== bestUci) {
            const histSq = this.rules.parseUciToSquares(historyUci);
            if (histSq) {
                arrows.push({ from: histSq.from, to: histSq.to, kind: 'HISTORY' });
            }
        }
        if (bestUci) {
            const bestSq = this.rules.parseUciToSquares(bestUci);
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
    executeMove(move, playerColor, selectedLevel, unlockedLevel) {
        const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
        const uciBefore = this.rules.getUciHistory();
        if (!movingPiece || !this.rules.makeMove(move)) {
            return;
        }
        const inAnalysis = this.navigator.isAnalysisMode();
        const twoPlayers = this.isTwoPlayers();
        const uciAfter = this.rules.getUciHistory();
        const ply = uciAfter.length;
        const playerMoveUci = uciAfter[ply - 1];
        this.navigator.recordLatestMove(this.rules);
        if (!this.navigator.isReplayMode()) {
            const savePromise = this.tracker.recordMove(this.rules, inAnalysis);
            if (!inAnalysis && !twoPlayers) {
                void savePromise.then(() => this.scorer.evaluateMoveAsync({
                    level: selectedLevel,
                    getSessionId: () => this.tracker.getSessionId(),
                    ply,
                    movesBefore: uciBefore,
                    playerMove: playerMoveUci
                }));
            }
        }
        this.selection.clear();
        this.hintArrows = [];
        this.lastMove = move;
        this.animator.animateMove(movingPiece, move, 170);
        this.callbacks.onSyncUi();
        this.renderCaptured();
        const outcome = this.rules.getOutcome();
        if (inAnalysis) {
            this.callbacks.onStatus(this.statusFormatter.formatAnalysisOutcome(this.rules, outcome));
            if (this.engineAnalysisEnabled) {
                void this.refreshPositionAnalysis();
            }
            return;
        }
        if (this.engineAnalysisEnabled) {
            void this.refreshPositionAnalysis();
        }
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        if (twoPlayers) {
            this.tracker.markTurnStart();
            this.orientation.scheduleFlipTo(this.rules.getTurn(), 220);
            this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true));
            return;
        }
        this.callbacks.onStatus('Бот думает...');
        void this.triggerBotMove(playerColor, selectedLevel, unlockedLevel);
    }
    async triggerBotMove(playerColor, selectedLevel, unlockedLevel = selectedLevel) {
        this.tracker.markTurnStart();
        const res = await this.engine.requestMove(selectedLevel, this.rules.getUciHistory());
        if (res.cancelled) {
            return;
        }
        if (!res.move) {
            this.callbacks.onStatus(`Ошибка: ${res.error ?? 'нет ответа'}`);
            return;
        }
        const botPiece = this.rules.getPiece(res.move.charCodeAt(0) - 97, res.move.charCodeAt(1) - 49);
        const applied = this.rules.makeUciMove(res.move);
        if (!applied) {
            this.callbacks.onStatus(`Некорректный ход движка: ${res.move}`);
            return;
        }
        this.navigator.recordLatestMove(this.rules);
        void this.tracker.recordMove(this.rules, false);
        this.hintArrows = [];
        this.lastMove = applied;
        if (botPiece) {
            this.animator.animateMove(botPiece, applied, 190);
        }
        this.callbacks.onSyncUi();
        this.renderCaptured();
        if (this.engineAnalysisEnabled) {
            void this.refreshPositionAnalysis();
        }
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        this.tracker.markTurnStart();
        this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false));
    }
    finishMatch(outcome, playerColor, selectedLevel, unlockedLevel) {
        this.finished = true;
        this.callbacks.onSyncUi();
        const uciMoves = this.rules.getUciHistory();
        const evaluated = this.evaluator.evaluate(outcome, playerColor, selectedLevel, unlockedLevel, uciMoves.length, this.scorer.getScore());
        if (evaluated.nextUnlockedLevel > unlockedLevel) {
            this.callbacks.onLevelUnlocked(evaluated.nextUnlockedLevel);
        }
        this.callbacks.onScoreChanged(evaluated.score, null);
        this.callbacks.onStatus(evaluated.statusText);
        if (!this.isTwoPlayers()) {
            this.callbacks.onMatchFinished?.(evaluated.score, Math.max(unlockedLevel, evaluated.nextUnlockedLevel), evaluated.movesCount);
        }
        if (uciMoves.length > 0) {
            void this.tracker.completeSession(evaluated.resultCode, evaluated.score, evaluated.movesCount, uciMoves.join(' '), this.rules.getSanHistory().join(' '));
        }
    }
    startLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
        }
        const tick = (now) => {
            this.renderer.render(this.rules, this.selection.getSelectedSquare(), this.selection.getLegalMoves(), this.lastMove, this.getCurrentHighlightedQuality(), this.animator.getAnimation(), this.animator.getJumpFlashStart(), this.orientation.isFlipped(), this.palette, this.hintArrows, this.navigator.isAnalysisOrReplay(), now);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }
}
//# sourceMappingURL=ChessMatchController.js.map