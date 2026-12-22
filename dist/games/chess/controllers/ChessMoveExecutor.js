import { ChessHintAdvisor } from '../core/ChessHintAdvisor.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';
export class ChessMoveExecutor {
    constructor(ctx) {
        this.statusFormatter = new ChessStatusFormatter();
        this.hintAdvisor = new ChessHintAdvisor();
        this.ctx = ctx;
    }
    handleBoardClick(clientX, clientY, playerColor, selectedLevel, unlockedLevel) {
        if (this.ctx.isPaused() ||
            this.ctx.engine.isThinking() ||
            this.ctx.selection.isPromoting() ||
            this.ctx.puzzleRunner.isLoading()) {
            return;
        }
        const isPuzzle = this.ctx.puzzleRunner.isActive();
        if (isPuzzle &&
            (this.ctx.puzzleRunner.isCompleted() || !this.ctx.puzzleRunner.getCurrentPuzzle())) {
            return;
        }
        const effectiveColor = isPuzzle
            ? this.ctx.puzzleRunner.getPlayerColor()
            : this.ctx.pvpRunner.isActive()
                ? this.ctx.pvpRunner.getPlayerColor()
                : playerColor;
        const twoPlayers = this.ctx.isTwoPlayers();
        if (!this.ctx.navigator.canPlayerMove(this.ctx.isFinished(), this.ctx.rules.getTurn(), effectiveColor, twoPlayers)) {
            return;
        }
        const sq = this.ctx.renderer.getSquareFromClient(clientX, clientY, this.ctx.orientation.isFlipped());
        if (!sq) {
            return;
        }
        const allowedColor = this.ctx.navigator.isAnalysisMode() || twoPlayers
            ? this.ctx.rules.getTurn()
            : effectiveColor;
        const action = this.ctx.selection.selectSquare(this.ctx.rules, sq, allowedColor);
        if (action.type === 'PROMOTION_REQUIRED') {
            this.ctx.onShowPromotion(true);
        }
        else if (action.type === 'MOVE') {
            this.executeMove(action.move, effectiveColor, selectedLevel, unlockedLevel);
        }
    }
    completePromotion(promo, playerColor, selectedLevel, unlockedLevel) {
        const move = this.ctx.selection.resolvePromotion(promo);
        this.ctx.onShowPromotion(false);
        if (move) {
            const effectiveColor = this.ctx.puzzleRunner.isActive()
                ? this.ctx.puzzleRunner.getPlayerColor()
                : this.ctx.pvpRunner.isActive()
                    ? this.ctx.pvpRunner.getPlayerColor()
                    : playerColor;
            this.executeMove(move, effectiveColor, selectedLevel, unlockedLevel);
        }
    }
    playAnalysisUciMove(uciMove, playerColor, selectedLevel, unlockedLevel) {
        if (this.ctx.selection.isPromoting() ||
            this.ctx.puzzleRunner.isActive() ||
            !this.ctx.navigator.isReplayMode()) {
            return;
        }
        if (!this.ctx.navigator.isAnalysisMode()) {
            const entered = this.ctx.navigator.toggleAnalysis(this.ctx.rules, this.ctx.animator);
            if (!entered || !entered.entered) {
                return;
            }
            this.ctx.analysis.enableAndStart(this.ctx.rules, this.ctx.navigator, this.ctx.scorer, this.ctx.getCurrentLevel());
        }
        const parsed = this.ctx.rules.parseUciToSquares(uciMove);
        if (!parsed) {
            return;
        }
        const promo = uciMove.length >= 5 ? uciMove[4].toLowerCase() : undefined;
        this.executeMove({ from: parsed.from, to: parsed.to, promotion: promo }, playerColor, selectedLevel, unlockedLevel);
    }
    async requestHint(selectedLevel, prevStatus) {
        if (this.ctx.puzzleRunner.isActive()) {
            this.ctx.puzzleRunner.showSolutionHint(this.ctx.rules, this.ctx.analysis);
            return;
        }
        if (this.ctx.engine.isThinking() ||
            this.ctx.selection.isPromoting() ||
            this.ctx.rules.getOutcome().status !== 'PLAYING') {
            return;
        }
        if (!this.ctx.tracker.hasHintsRemaining()) {
            this.ctx.onShowHint('Лимит подсказок на эту партию исчерпан (0/3).');
            this.ctx.onSyncUi();
            return;
        }
        this.ctx.onStatus('Анализ позиции...');
        const res = await this.ctx.engine.requestMove(Math.max(18, selectedLevel), this.ctx.rules.getUciHistory());
        if (res.cancelled) {
            return;
        }
        this.ctx.onStatus(prevStatus);
        if (!res.move) {
            return;
        }
        const advice = this.hintAdvisor.buildAdvice(this.ctx.rules, res.move);
        const ply = this.ctx.rules.getUciHistory().length + 1;
        const side = this.ctx.rules.getTurn();
        const allowed = await this.ctx.tracker.logHint(ply, side, advice);
        this.ctx.onSyncUi();
        if (!allowed) {
            this.ctx.onShowHint('Лимит подсказок на эту партию исчерпан (0/3).');
            return;
        }
        const rem = this.ctx.tracker.getHintsRemaining();
        this.ctx.onShowHint(`${advice} (осталось подсказок: ${rem})`);
    }
    executeMove(move, playerColor, selectedLevel, unlockedLevel) {
        const movingPiece = this.ctx.rules.getPiece(move.from.file, move.from.rank);
        const uciBefore = this.ctx.rules.getUciHistory();
        if (!movingPiece || !this.ctx.rules.makeMove(move)) {
            return;
        }
        const inAnalysis = this.ctx.navigator.isAnalysisMode();
        const twoPlayers = this.ctx.isTwoPlayers();
        const uciAfter = this.ctx.rules.getUciHistory();
        const ply = uciAfter.length;
        const playerMoveUci = uciAfter[ply - 1];
        this.ctx.navigator.recordLatestMove(this.ctx.rules);
        const outcome = this.ctx.rules.getOutcome();
        this.ctx.selection.clear();
        this.ctx.analysis.clearArrows();
        this.ctx.onHideHint();
        this.ctx.setLastMove(move);
        this.ctx.animator.animateMove(movingPiece, move, 170);
        this.ctx.onSyncUi();
        this.ctx.renderCaptured();
        if (this.ctx.puzzleRunner.isActive()) {
            this.ctx.puzzleRunner.handlePlayerMove(move, this.ctx.rules, this.ctx.navigator, this.ctx.animator, this.ctx.analysis);
            return;
        }
        if (this.ctx.pvpRunner.isActive()) {
            const pvpOutcome = this.ctx.pvpRunner.submitMove(this.ctx.rules, outcome);
            if (pvpOutcome.isFinished) {
                this.ctx.setFinished(true);
            }
            this.ctx.onStatus(this.ctx.pvpRunner.formatStatus(this.ctx.rules, this.ctx.isFinished()));
            return;
        }
        if (!this.ctx.navigator.isReplayMode()) {
            const savePromise = this.ctx.tracker.recordMove(this.ctx.rules, inAnalysis);
            if (!inAnalysis && !twoPlayers) {
                this.ctx.botRunner.evaluatePlayerMove(selectedLevel, ply, uciBefore, playerMoveUci, savePromise);
            }
        }
        if (inAnalysis) {
            this.ctx.onStatus(this.statusFormatter.formatAnalysisOutcome(this.ctx.rules, outcome));
            if (this.ctx.analysis.isEnabled()) {
                void this.ctx.analysis.refresh(this.ctx.rules, this.ctx.navigator, this.ctx.scorer);
            }
            return;
        }
        if (this.ctx.analysis.isEnabled()) {
            void this.ctx.analysis.refresh(this.ctx.rules, this.ctx.navigator, this.ctx.scorer);
        }
        if (outcome.status !== 'PLAYING') {
            this.ctx.botRunner.finishMatch(this.ctx.rules, outcome, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        if (twoPlayers) {
            this.ctx.tracker.markTurnStart();
            this.ctx.orientation.scheduleFlipTo(this.ctx.rules.getTurn(), 220);
            this.ctx.onStatus(this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, true));
            return;
        }
        this.ctx.onStatus('Бот думает...');
        void this.ctx.botRunner.triggerBotMove(this.ctx.rules, this.ctx.navigator, this.ctx.animator, this.ctx.analysis, playerColor, selectedLevel, unlockedLevel);
    }
}
//# sourceMappingURL=ChessMoveExecutor.js.map