import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { pickRandomChessPalette } from '../core/ChessTheme.js';
import { ChessRenderLoop } from '../renderers/ChessRenderLoop.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBoardNavigationHandler } from './ChessBoardNavigationHandler.js';
import { ChessBotMatchRunner } from './ChessBotMatchRunner.js';
import { ChessClockController } from './ChessClockController.js';
import { ChessMatchLifecycle } from './ChessMatchLifecycle.js';
import { ChessMoveExecutor } from './ChessMoveExecutor.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPuzzleRunner } from './ChessPuzzleRunner.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';
export class ChessMatchController {
    constructor(renderer, animator, orientation, engine, engineApi, sessionApi, puzzleApi, capturedView, callbacks) {
        this.rules = new ChessRules();
        this.navigator = new ChessSessionNavigator();
        this.selection = new ChessBoardSelection();
        this.clock = new ChessClockController();
        this.pvpRunner = new ChessPvpMatchRunner();
        this.palette = pickRandomChessPalette();
        this.lastMove = null;
        this.currentLevel = 1;
        this.finished = false;
        this.isPaused = false;
        this.gameOverBanner = null;
        this.isDrawNegotiating = false;
        this.drawCooldownPly = 0;
        this.renderLoop = new ChessRenderLoop(renderer);
        this.animator = animator;
        this.orientation = orientation;
        this.engine = engine;
        this.engineApi = engineApi;
        this.capturedView = capturedView;
        this.callbacks = callbacks;
        this.tracker = new ChessSessionTracker(sessionApi, (ratings, delta) => this.callbacks.onRatingsUpdated(ratings, delta));
        this.analysis = new ChessAnalysisController(engineApi, {
            onSyncUi: () => this.callbacks.onSyncUi(),
            onAnalysisLoading: (h, p, e) => this.callbacks.onAnalysisLoading(h, p, e),
            onAnalysisResult: (l, h, b, p, e, err) => this.callbacks.onAnalysisResult(l, h, b, p, e, err),
            onAnalysisClear: () => this.callbacks.onAnalysisClear()
        });
        this.scorer = new ChessMoveScorer(engineApi, () => {
            this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
            this.callbacks.onSyncUi();
        });
        this.puzzleRunner = new ChessPuzzleRunner(puzzleApi, {
            onStatus: text => this.callbacks.onStatus(text),
            onSyncUi: () => this.callbacks.onSyncUi(),
            onRenderCaptured: () => this.renderCaptured(),
            onLastMove: move => {
                this.lastMove = move;
            },
            onOrientation: color => this.orientation.setOrientation(color),
            onShowHint: advice => this.callbacks.onShowHint(advice),
            onHideHint: () => this.callbacks.onHideHint(),
            onSolvedCountUpdated: count => this.callbacks.onPuzzleSolvedCountUpdated(count),
            onRatingsUpdated: (ratings, delta) => this.callbacks.onRatingsUpdated(ratings, delta)
        });
        const botRunner = new ChessBotMatchRunner(this.engine, this.tracker, this.scorer, {
            onStatus: text => this.callbacks.onStatus(text),
            onSyncUi: () => this.callbacks.onSyncUi(),
            onRenderCaptured: () => this.renderCaptured(),
            onLastMove: move => {
                this.lastMove = move;
            },
            onScoreChanged: (score, delta) => this.callbacks.onScoreChanged(score, delta),
            onLevelUnlocked: level => this.callbacks.onLevelUnlocked(level),
            onMatchFinished: callbacks.onMatchFinished,
            onFinishedState: () => {
                this.finished = true;
            },
            onGameOverBanner: banner => {
                this.gameOverBanner = banner;
            },
            onBotMoveCommitted: (movedSide, nextSide) => {
                this.clock.onMoveCommitted(movedSide, nextSide);
                this.syncClockDisplay();
            }
        });
        this.botRunner = botRunner;
        this.lifecycle = new ChessMatchLifecycle({
            rules: this.rules,
            navigator: this.navigator,
            animator: this.animator,
            orientation: this.orientation,
            tracker: this.tracker,
            scorer: this.scorer,
            analysis: this.analysis,
            botRunner,
            pvpRunner: this.pvpRunner,
            puzzleRunner: this.puzzleRunner,
            clock: this.clock,
            syncClockDisplay: () => this.syncClockDisplay(),
            getPalette: () => this.palette,
            setPalette: p => {
                this.palette = p;
            },
            getCurrentLevel: () => this.currentLevel,
            setCurrentLevel: lvl => {
                this.currentLevel = lvl;
            },
            setLastMove: m => {
                this.lastMove = m;
            },
            setGameOverBanner: banner => {
                this.gameOverBanner = banner;
            },
            isFinished: () => this.finished,
            setFinished: f => {
                this.finished = f;
            },
            hasMoves: () => this.hasMoves(),
            isTwoPlayers: () => this.isTwoPlayers(),
            clearTransient: keep => this.clearTransient(keep),
            renderCaptured: () => this.renderCaptured(),
            startRenderLoop: () => this.startRenderLoop(),
            onStatus: text => this.callbacks.onStatus(text),
            onSyncUi: () => this.callbacks.onSyncUi(),
            onScoreChanged: (s, d) => this.callbacks.onScoreChanged(s, d),
            onMatchFinished: callbacks.onMatchFinished
        });
        this.moveExecutor = new ChessMoveExecutor({
            rules: this.rules,
            navigator: this.navigator,
            selection: this.selection,
            renderer,
            animator: this.animator,
            orientation: this.orientation,
            engine: this.engine,
            tracker: this.tracker,
            scorer: this.scorer,
            analysis: this.analysis,
            botRunner,
            pvpRunner: this.pvpRunner,
            puzzleRunner: this.puzzleRunner,
            clock: this.clock,
            syncClockDisplay: () => this.syncClockDisplay(),
            getCurrentLevel: () => this.currentLevel,
            isPaused: () => this.isPaused,
            isFinished: () => this.finished,
            setFinished: f => {
                this.finished = f;
            },
            isTwoPlayers: () => this.isTwoPlayers(),
            setLastMove: m => {
                this.lastMove = m;
            },
            renderCaptured: () => this.renderCaptured(),
            onShowPromotion: show => this.callbacks.onShowPromotion(show),
            onShowHint: advice => this.callbacks.onShowHint(advice),
            onHideHint: () => this.callbacks.onHideHint(),
            onStatus: text => this.callbacks.onStatus(text),
            onSyncUi: () => this.callbacks.onSyncUi()
        });
        this.navHandler = new ChessBoardNavigationHandler({
            rules: this.rules,
            navigator: this.navigator,
            selection: this.selection,
            animator: this.animator,
            orientation: this.orientation,
            engine: this.engine,
            tracker: this.tracker,
            scorer: this.scorer,
            analysis: this.analysis,
            botRunner,
            pvpRunner: this.pvpRunner,
            puzzleRunner: this.puzzleRunner,
            getLastMove: () => this.lastMove,
            setLastMove: m => {
                this.lastMove = m;
            },
            getCurrentLevel: () => this.currentLevel,
            isFinished: () => this.finished,
            isTwoPlayers: () => this.isTwoPlayers(),
            clearTransient: keep => this.clearTransient(keep),
            renderCaptured: () => this.renderCaptured(),
            onShowPromotion: show => this.callbacks.onShowPromotion(show),
            onStatus: text => this.callbacks.onStatus(text),
            onSyncUi: () => this.callbacks.onSyncUi()
        });
    }
    setTimeControl(presetId) {
        this.clock.configure(presetId);
        this.syncClockDisplay();
    }
    syncClockDisplay() {
        const state = this.clock.getState();
        this.callbacks.onClockUpdated?.(state.enabled, state.whiteMs, state.blackMs, state.activeSide, this.orientation.isFlipped(), state.isDaily);
    }
    canOfferDraw(playerColor) {
        if (this.puzzleRunner.isActive() ||
            this.pvpRunner.isActive() ||
            this.finished ||
            this.navigator.isAnalysisOrReplay() ||
            this.engine.isThinking() ||
            this.isDrawNegotiating ||
            this.selection.isPromoting()) {
            return false;
        }
        const ply = this.rules.getUciHistory().length;
        if (ply < 4 || ply < this.drawCooldownPly) {
            return false;
        }
        return this.isTwoPlayers() || this.rules.getTurn() === playerColor;
    }
    async offerDraw(playerColor, selectedLevel, unlockedLevel) {
        if (!this.canOfferDraw(playerColor)) {
            return;
        }
        if (this.isTwoPlayers()) {
            this.clearTransient(false);
            this.clock.stop();
            this.syncClockDisplay();
            this.botRunner.finishMatch(this.rules, { status: 'DRAW_INSUFFICIENT' }, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        const prevStatus = this.rules.getTurn() === playerColor ? 'Ваш ход' : 'Ход соперника';
        this.isDrawNegotiating = true;
        this.callbacks.onSyncUi();
        this.callbacks.onStatus('Предложение ничьей • Оценка позиции...');
        const uciHistory = this.rules.getUciHistory();
        const res = await this.engineApi.analyzePosition(uciHistory, 1);
        this.isDrawNegotiating = false;
        if (this.finished || this.navigator.isAnalysisOrReplay()) {
            this.callbacks.onSyncUi();
            return;
        }
        if (!res.ok || res.lines.length === 0) {
            this.callbacks.onSyncUi();
            this.callbacks.onStatus(prevStatus);
            return;
        }
        const top = res.lines[0];
        const turnSign = this.rules.getTurn() === 'w' ? 1 : -1;
        const whiteCp = top.scoreCp * turnSign;
        const whiteMate = top.mateIn * turnSign;
        const botSign = playerColor === 'w' ? -1 : 1;
        const botAdvantageCp = whiteCp * botSign;
        const botMate = whiteMate * botSign;
        if (botMate <= 0 && botAdvantageCp <= 40) {
            this.clearTransient(false);
            this.clock.stop();
            this.syncClockDisplay();
            this.botRunner.finishMatch(this.rules, { status: 'DRAW_INSUFFICIENT' }, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        this.drawCooldownPly = uciHistory.length + 6;
        this.callbacks.onSyncUi();
        this.callbacks.onShowHint('Соперник отклонил предложение ничьей: у него есть преимущество. Повторить предложение можно через 3 хода.');
        this.callbacks.onStatus('Ничья отклонена • Ваш ход');
    }
    tryPlaySanMove(rawSan, forceCommit, playerColor, selectedLevel, unlockedLevel) {
        return this.moveExecutor.tryPlaySanMove(rawSan, forceCommit, playerColor, selectedLevel, unlockedLevel);
    }
    setPvpService(service) {
        this.pvpRunner.setService(service);
    }
    isPvpMode() {
        return this.pvpRunner.isActive();
    }
    isPuzzleMode() {
        return this.puzzleRunner.isActive();
    }
    isPuzzleLoading() {
        return this.puzzleRunner.isLoading();
    }
    isPuzzleCompleted() {
        return this.puzzleRunner.isCompleted();
    }
    isPuzzleFailed() {
        return this.puzzleRunner.isFailed();
    }
    hasActivePuzzle() {
        return this.puzzleRunner.getCurrentPuzzle() !== null;
    }
    getHintsRemaining() {
        return this.tracker.getHintsRemaining();
    }
    canUndo(playerColor) {
        if (this.finished ||
            this.pvpRunner.isActive() ||
            this.puzzleRunner.isActive() ||
            this.navigator.isAnalysisOrReplay() ||
            !this.tracker.hasUndosRemaining()) {
            return false;
        }
        const len = this.rules.getUciHistory().length;
        if (len === 0) {
            return false;
        }
        if (!this.isTwoPlayers() && playerColor === 'b' && len <= 1) {
            return false;
        }
        return true;
    }
    undoMove(playerColor) {
        this.navHandler.undoMove(playerColor);
    }
    startPuzzleTraining(phase) {
        this.lifecycle.startPuzzleTraining(phase);
    }
    retryCurrentPuzzle() {
        this.puzzleRunner.retryCurrent(this.rules, this.navigator, this.animator, this.analysis);
    }
    loadNextPuzzle() {
        return this.puzzleRunner.loadNext(this.rules, this.navigator, this.animator, this.analysis);
    }
    getActivePvpMatchId() {
        return this.pvpRunner.getMatchId();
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
        return this.analysis.isEnabled();
    }
    setPaused(paused) {
        this.isPaused = paused;
        this.clock.setPaused(paused);
    }
    stop() {
        this.callbacks.onHideHint();
        this.clock.stop();
        this.puzzleRunner.stop();
        this.orientation.cancelScheduledFlip();
        this.engine.cancelPending();
        this.analysis.cancel();
        this.renderLoop.stop();
    }
    clearTransient(keepEngineAnalysis = false) {
        this.orientation.cancelScheduledFlip();
        this.engine.cancelPending();
        this.selection.clear();
        this.callbacks.onShowPromotion(false);
        this.callbacks.onHideHint();
        if (keepEngineAnalysis) {
            this.analysis.cancel();
            this.analysis.clearArrows();
        }
        else {
            this.analysis.reset();
        }
    }
    startPvpMatch(match, myUserId) {
        this.lifecycle.startPvpMatch(match, myUserId);
    }
    syncPvpMatch(match) {
        this.lifecycle.syncPvpMatch(match);
    }
    startNew(playerColor, selectedLevel, abandonCurrent = true) {
        this.lifecycle.startNew(playerColor, selectedLevel, abandonCurrent);
    }
    resumeSession(session, unlockedLevel) {
        this.lifecycle.resumeSession(session, unlockedLevel);
    }
    resign(playerColor, selectedLevel, unlockedLevel) {
        void selectedLevel;
        this.lifecycle.resign(playerColor, unlockedLevel);
    }
    loadReplay(item) {
        this.lifecycle.loadReplay(item);
    }
    toggleEngineAnalysis() {
        this.navHandler.toggleEngineAnalysis();
    }
    toggleAnalysis(playerColor, selectedLevel) {
        this.navHandler.toggleAnalysis(playerColor, selectedLevel);
    }
    navigate(fn, playerColor) {
        this.navHandler.navigate(fn, playerColor);
    }
    playAnalysisUciMove(uciMove, playerColor, selectedLevel, unlockedLevel) {
        this.moveExecutor.playAnalysisUciMove(uciMove, playerColor, selectedLevel, unlockedLevel);
    }
    handleBoardClick(clientX, clientY, playerColor, selectedLevel, unlockedLevel) {
        this.moveExecutor.handleBoardClick(clientX, clientY, playerColor, selectedLevel, unlockedLevel);
    }
    completePromotion(promo, playerColor, selectedLevel, unlockedLevel) {
        this.moveExecutor.completePromotion(promo, playerColor, selectedLevel, unlockedLevel);
    }
    requestHint(selectedLevel, prevStatus) {
        return this.moveExecutor.requestHint(selectedLevel, prevStatus);
    }
    startRenderLoop() {
        this.renderLoop.start({
            rules: this.rules,
            selection: this.selection,
            navigator: this.navigator,
            scorer: this.scorer,
            animator: this.animator,
            orientation: this.orientation,
            analysis: this.analysis,
            getLastMove: () => this.lastMove,
            getPalette: () => this.palette,
            getGameOverBanner: () => this.gameOverBanner,
            onTick: now => this.handleClockTick(now)
        });
    }
    handleClockTick(now) {
        if (this.isPaused ||
            this.finished ||
            this.puzzleRunner.isActive() ||
            this.pvpRunner.isActive() ||
            this.navigator.isAnalysisOrReplay()) {
            return;
        }
        const flaggedSide = this.clock.tick(now);
        this.syncClockDisplay();
        if (flaggedSide) {
            this.handleFlagFall(flaggedSide);
        }
    }
    handleFlagFall(loserColor) {
        this.clearTransient(false);
        this.finished = true;
        this.clock.stop();
        const winner = loserColor === 'w' ? 'b' : 'w';
        const winnerLabel = winner === 'w' ? 'Белые' : 'Чёрные';
        const isTwo = this.isTwoPlayers();
        const playerColor = this.orientation.getOrientation();
        const isWin = isTwo ? winner === 'w' : winner === playerColor;
        const movesCount = Math.ceil(this.rules.getUciHistory().length / 2);
        const score = isWin ? Math.max(50, this.scorer.getScore()) : Math.round(this.scorer.getScore() * 0.5);
        this.gameOverBanner = {
            title: isTwo ? `ВРЕМЯ! ПОБЕДИЛИ ${winnerLabel.toUpperCase()}` : isWin ? 'ВРЕМЯ СОПЕРНИКА ВЫШЛО' : 'ВАШЕ ВРЕМЯ ВЫШЛО',
            subtitle: `ХОДОВ: ${movesCount}`,
            tone: isTwo ? 'DRAW' : isWin ? 'WIN' : 'LOSS',
            startTime: performance.now()
        };
        this.callbacks.onScoreChanged(score, null);
        this.callbacks.onStatus(`Время вышло • Победили ${winnerLabel}`);
        this.callbacks.onSyncUi();
    }
    getUndosRemaining() {
        return this.tracker.getUndosRemaining();
    }
}
//# sourceMappingURL=ChessMatchController.js.map