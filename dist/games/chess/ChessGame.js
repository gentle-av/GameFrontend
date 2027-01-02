import { ApiClient } from '../../core/http/ApiClient.js';
import { ChessEngineApiClient } from './api/ChessEngineApiClient.js';
import { ChessPuzzleApiClient } from './api/ChessPuzzleApiClient.js';
import { ChessSessionApiClient } from './api/ChessSessionApiClient.js';
import { ChessEngineCoordinator } from './controllers/ChessEngineCoordinator.js';
import { ChessMatchController } from './controllers/ChessMatchController.js';
import { MAX_HINTS_PER_GAME, MAX_UNDOS_PER_GAME } from './controllers/ChessSessionTracker.js';
import { ChessBoardOrientation } from './core/ChessBoardOrientation.js';
import { MAX_CHESS_LEVEL, PUZZLE_TRAINING_LEVEL, PVP_ONLINE_LEVEL, TWO_PLAYERS_LEVEL } from './core/ChessLevels.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardAnimator } from './renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessAnalysisPanel } from './ui/ChessAnalysisPanel.js';
import { ChessCapturedView } from './ui/ChessCapturedView.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { ChessToolbarView } from './ui/ChessToolbarView.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';
export class ChessGame {
    setOnTrackChange(cb) {
        this.onTrackChange = cb;
    }
    constructor(ui, initialUnlockedLevel = 1, onMatchFinished) {
        this.playerColor = 'w';
        this.selectedLevel = 1;
        this.lastBotLevel = 1;
        this.unlockedLevel = 1;
        this.puzzlePhase = 'ALL';
        this.isPaused = false;
        this.pvpService = null;
        this.currentUserId = 0;
        this.pvpUnsubscribe = null;
        this.hintHideTimer = null;
        this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, initialUnlockedLevel));
        this.selectedLevel = this.unlockedLevel;
        this.lastBotLevel = this.unlockedLevel;
        const hideHintPopup = () => {
            if (this.hintHideTimer !== null) {
                window.clearTimeout(this.hintHideTimer);
                this.hintHideTimer = null;
            }
            ui.hintToastElement.classList.add('hidden');
        };
        const showHintPopup = (advice) => {
            ui.hintToastTextElement.textContent = advice;
            ui.hintToastElement.classList.remove('hidden');
            if (this.hintHideTimer !== null) {
                window.clearTimeout(this.hintHideTimer);
            }
            this.hintHideTimer = window.setTimeout(hideHintPopup, 7500);
        };
        ui.hintToastCloseButton.addEventListener('click', hideHintPopup);
        const api = new ApiClient();
        const engineApi = new ChessEngineApiClient(api);
        const puzzleApi = new ChessPuzzleApiClient(api);
        this.sessionApi = new ChessSessionApiClient(api);
        this.engine = new ChessEngineCoordinator(engineApi, () => this.updateControls());
        this.orientation = new ChessBoardOrientation(side => {
            this.toolbar.updateColor(side, this.selectedLevel === TWO_PLAYERS_LEVEL);
            this.match.renderCaptured();
            this.match.syncClockDisplay();
        });
        this.analysisPanel = new ChessAnalysisPanel(ui.analysisPanelElement, uciMove => this.match.playAnalysisUciMove(uciMove, this.playerColor, this.selectedLevel, this.unlockedLevel));
        this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToNode(nodeId, r, a, l, f, c, two), this.playerColor));
        this.historyModal = new ChessHistoryModal(ui.historyOverlay, ui.historyListElement, ui.historyCloseButton, this.sessionApi, item => this.loadReplayGame(item), ratings => this.toolbar.setRatings(ratings));
        this.match = new ChessMatchController(new ChessBoardRenderer(ui.canvas), new ChessBoardAnimator(), this.orientation, this.engine, engineApi, this.sessionApi, puzzleApi, new ChessCapturedView(ui.capturedTopElement, ui.capturedBottomElement), {
            onStatus: text => this.toolbar.setStatus(text),
            onSyncUi: () => this.syncUi(),
            onScoreChanged: (score, delta) => this.toolbar.updateMoveScore(score, delta),
            onLevelUnlocked: level => this.setUnlockedLevel(level),
            onMatchFinished,
            onShowPromotion: show => ui.promotionOverlay.classList.toggle('hidden', !show),
            onShowHint: advice => showHintPopup(advice),
            onHideHint: () => hideHintPopup(),
            onPuzzleSolvedCountUpdated: solvedCount => this.toolbar.updatePuzzleSolvedCount(solvedCount, this.puzzlePhase),
            onRatingsUpdated: (ratings, delta) => this.toolbar.setRatings(ratings, delta),
            onAnalysisLoading: (historySan, playedSan, playedEval) => this.analysisPanel.setLoading(historySan, playedSan, playedEval),
            onAnalysisResult: (lines, historySan, bestSan, playedSan, playedEval, error) => this.analysisPanel.render(lines, historySan, bestSan, playedSan, playedEval, error),
            onAnalysisClear: () => this.analysisPanel.setVisible(false),
            onClockUpdated: (enabled, wMs, bMs, activeSide, flipped, isDaily) => this.toolbar.updateClocks(enabled, wMs, bMs, activeSide, flipped, isDaily)
        });
        this.toolbar = new ChessToolbarView(ui, {
            onLevelChange: level => this.changeLevel(level),
            onTimeControlChange: presetId => {
                this.match.setTimeControl(presetId);
                this.startNewMatch(true);
            },
            onPuzzleToggle: () => this.togglePuzzleMode(),
            onPuzzlePhaseChange: phase => this.changePuzzlePhase(phase),
            onPuzzleRetry: () => this.match.retryCurrentPuzzle(),
            onPuzzleNext: () => {
                this.onTrackChange?.();
                void this.match.loadNextPuzzle();
            },
            onPvpSwitch: () => this.handlePvpSwitch(),
            onTwoPlayersToggle: () => this.toggleTwoPlayersMode(),
            onColorToggle: () => this.togglePlayerColor(),
            onNewGame: () => this.startNewMatch(true),
            onAnalysisToggle: () => this.match.toggleAnalysis(this.playerColor, this.selectedLevel),
            onEngineAnalysisToggle: () => this.match.toggleEngineAnalysis(),
            onUndoMove: () => this.match.undoMove(this.playerColor),
            onHintRequest: () => void this.match.requestHint(this.selectedLevel === TWO_PLAYERS_LEVEL ? 20 : this.selectedLevel, this.toolbar.getStatus()),
            onResign: () => this.match.resign(this.playerColor, this.selectedLevel, this.unlockedLevel),
            onHistoryOpen: () => void this.historyModal.open(),
            onNavFirst: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToFirst(r, a, l, f, c, two), this.playerColor),
            onNavPrev: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepBackward(r, a, l, f, c, two), this.playerColor),
            onNavNext: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepForward(r, a, l, f, c, two), this.playerColor),
            onNavLast: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToLast(r, a, l, f, c, two), this.playerColor),
            onOfferDraw: () => void this.match.offerDraw(this.playerColor, this.selectedLevel, this.unlockedLevel)
        });
        let baseStatusBeforeTyping = '';
        this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
            onBoardPointerDown: (x, y) => this.match.handleBoardClick(x, y, this.playerColor, this.selectedLevel, this.unlockedLevel),
            onPromotionSelect: promo => this.match.completePromotion(promo, this.playerColor, this.selectedLevel, this.unlockedLevel),
            onSanBufferChange: buffer => {
                const current = this.toolbar.getStatus();
                if (!current.startsWith('Ввод:')) {
                    baseStatusBeforeTyping = current;
                }
                if (buffer.length > 0) {
                    this.toolbar.setStatus(`Ввод: ${buffer}`);
                }
                else if (baseStatusBeforeTyping) {
                    this.toolbar.setStatus(baseStatusBeforeTyping);
                }
            },
            onSanInput: (buffer, forceCommit) => this.match.tryPlaySanMove(buffer, forceCommit, this.playerColor, this.selectedLevel, this.unlockedLevel),
            onRestartRequested: () => {
                if (this.match.isPvpMode()) {
                    return;
                }
                if (this.match.isPuzzleMode()) {
                    if (this.match.isPuzzleCompleted() && !this.match.isPuzzleLoading()) {
                        void this.match.loadNextPuzzle();
                    }
                    return;
                }
                if (this.match.isFinished() && !this.match.navigator.isReplayMode()) {
                    this.startNewMatch(false);
                }
            },
            canHandleKeyboard: () => !this.isPaused && !this.historyModal.isOpen()
        });
        this.syncLevelSelector();
    }
    bindPvp(pvpService, currentUserId, initialMatchId) {
        this.pvpService = pvpService ?? null;
        this.currentUserId = currentUserId ?? 0;
        this.match.setPvpService(this.pvpService);
        if (this.pvpUnsubscribe) {
            this.pvpUnsubscribe();
            this.pvpUnsubscribe = null;
        }
        if (this.pvpService) {
            this.pvpUnsubscribe = this.pvpService.subscribe(state => {
                if (state.ratings) {
                    this.toolbar.setRatings(state.ratings);
                }
                const activeId = this.match.getActivePvpMatchId();
                if (activeId !== null) {
                    const updated = state.active_matches.find(m => m.id === activeId) ??
                        state.finished_matches.find(m => m.id === activeId);
                    if (updated) {
                        this.match.syncPvpMatch(updated);
                    }
                }
                this.updateControls();
            });
        }
        if (initialMatchId && this.pvpService) {
            void this.openPvpMatch(initialMatchId);
        }
        else {
            void this.boot();
        }
    }
    async openPvpMatch(matchId) {
        if (!this.pvpService) {
            return;
        }
        await this.pvpService.poll();
        const target = this.pvpService.getMatchById(matchId);
        if (!target) {
            return;
        }
        this.historyModal.close();
        this.pvpService.setActiveBoardMatchId(target.id);
        const myColor = target.white_user_id === this.currentUserId ? 'w' : 'b';
        const opponentName = myColor === 'w' ? target.black_username : target.white_username;
        this.toolbar.updateLevelInfo(PVP_ONLINE_LEVEL);
        this.toolbar.setStatus(`PvP vs ${opponentName}`);
        this.toolbar.updateColor(myColor, false);
        this.match.startPvpMatch(target, this.currentUserId);
        this.updateControls();
    }
    setUnlockedLevel(level) {
        this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(this.unlockedLevel, level));
        this.syncLevelSelector();
    }
    setPaused(paused) {
        this.isPaused = paused;
        this.match.setPaused(paused);
    }
    destroy() {
        if (this.hintHideTimer !== null) {
            window.clearTimeout(this.hintHideTimer);
            this.hintHideTimer = null;
        }
        this.pvpService?.setActiveBoardMatchId(null);
        if (this.pvpUnsubscribe) {
            this.pvpUnsubscribe();
            this.pvpUnsubscribe = null;
        }
        this.match.stop();
        this.inputController.destroy();
    }
    async boot() {
        this.toolbar.setStatus('Проверка незаконченной партии...');
        const { session: active, ratings } = await this.sessionApi.fetchActiveSession();
        if (ratings) {
            this.toolbar.setRatings(ratings);
        }
        if (active && active.uci_moves.trim().length > 0) {
            this.playerColor = active.player_color === 'b' ? 'b' : 'w';
            if (active.level === TWO_PLAYERS_LEVEL) {
                this.selectedLevel = TWO_PLAYERS_LEVEL;
            }
            else {
                this.selectedLevel = Math.min(this.unlockedLevel, Math.max(1, active.level));
                this.lastBotLevel = this.selectedLevel;
            }
            const isTwo = this.selectedLevel === TWO_PLAYERS_LEVEL;
            this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
            this.toolbar.updateLevelInfo(this.selectedLevel);
            this.toolbar.updateColor(this.orientation.getOrientation(), isTwo);
            this.match.resumeSession(active, this.unlockedLevel);
            return;
        }
        this.startNewMatch(false);
    }
    startNewMatch(abandonPrevious = true) {
        this.historyModal.close();
        this.onTrackChange?.();
        if (this.selectedLevel === PUZZLE_TRAINING_LEVEL) {
            this.startPuzzleMode();
            return;
        }
        const isTwo = this.selectedLevel === TWO_PLAYERS_LEVEL;
        this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
        this.toolbar.updateLevelInfo(this.selectedLevel);
        this.toolbar.updateColor(isTwo ? 'w' : this.playerColor, isTwo);
        this.match.startNew(this.playerColor, this.selectedLevel, abandonPrevious);
    }
    togglePuzzleMode() {
        if (this.selectedLevel === PUZZLE_TRAINING_LEVEL) {
            this.selectedLevel = Math.min(this.unlockedLevel, Math.max(1, this.lastBotLevel));
            void this.boot();
            return;
        }
        if (this.selectedLevel !== TWO_PLAYERS_LEVEL) {
            this.lastBotLevel = this.selectedLevel;
        }
        this.selectedLevel = PUZZLE_TRAINING_LEVEL;
        this.startPuzzleMode();
    }
    startPuzzleMode() {
        this.historyModal.close();
        this.toolbar.renderLevels(this.unlockedLevel, PUZZLE_TRAINING_LEVEL);
        this.toolbar.updateLevelInfo(PUZZLE_TRAINING_LEVEL);
        this.match.startPuzzleTraining(this.puzzlePhase);
    }
    changePuzzlePhase(phase) {
        this.puzzlePhase = phase;
        if (this.selectedLevel === PUZZLE_TRAINING_LEVEL) {
            this.startPuzzleMode();
        }
    }
    findOtherReadyPvpMatch(currentMatchId) {
        const matches = this.pvpService?.getState().active_matches ?? [];
        return matches.find(m => {
            if (m.id === currentMatchId) {
                return false;
            }
            const col = m.white_user_id === this.currentUserId ? 'w' : 'b';
            return m.turn === col;
        });
    }
    handlePvpSwitch() {
        const currentId = this.match.getActivePvpMatchId();
        if (this.match.isPvpMode()) {
            const otherReady = this.findOtherReadyPvpMatch(currentId);
            if (otherReady) {
                void this.openPvpMatch(otherReady.id);
                return;
            }
            this.pvpService?.setActiveBoardMatchId(null);
            void this.boot();
            return;
        }
        const matches = this.pvpService?.getState().active_matches ?? [];
        if (matches.length > 0) {
            const myTurn = this.findOtherReadyPvpMatch(null);
            void this.openPvpMatch((myTurn ?? matches[0]).id);
        }
    }
    updateControls() {
        const navFlags = this.match.navigator.getNavFlags();
        const isPvp = this.match.isPvpMode();
        const currentId = this.match.getActivePvpMatchId();
        const activeMatches = this.pvpService?.getState().active_matches ?? [];
        const hasMyTurn = activeMatches.some(m => {
            const col = m.white_user_id === this.currentUserId ? 'w' : 'b';
            return m.turn === col;
        });
        const otherReady = isPvp ? this.findOtherReadyPvpMatch(currentId) : undefined;
        const otherOpponentName = otherReady
            ? otherReady.white_user_id === this.currentUserId
                ? otherReady.black_username
                : otherReady.white_username
            : undefined;
        this.toolbar.updatePvpSwitch(isPvp, activeMatches.length, hasMyTurn, otherOpponentName);
        this.toolbar.updateControlsState({
            isPuzzleMode: this.match.isPuzzleMode(),
            isPuzzleLoading: this.match.isPuzzleLoading(),
            isPuzzleCompleted: this.match.isPuzzleCompleted(),
            isPuzzleFailed: this.match.isPuzzleFailed(),
            hasActivePuzzle: this.match.hasActivePuzzle(),
            isPvpMode: isPvp,
            isTwoPlayers: this.selectedLevel === TWO_PLAYERS_LEVEL,
            isAnalysisMode: this.match.navigator.isAnalysisMode(),
            isEngineAnalysisEnabled: this.match.isEngineAnalysisEnabled(),
            isReplayMode: this.match.navigator.isReplayMode(),
            isThinking: this.engine.isThinking(),
            isFinished: this.match.isFinished(),
            hasMoves: this.match.hasMoves(),
            canUndo: this.match.canUndo(this.playerColor),
            canOfferDraw: this.match.canOfferDraw(this.playerColor),
            atStart: navFlags.atStart,
            atEnd: navFlags.atEnd,
            hintsRemaining: this.match.getHintsRemaining(),
            maxHints: MAX_HINTS_PER_GAME,
            undosRemaining: this.match.getUndosRemaining(),
            maxUndos: MAX_UNDOS_PER_GAME
        });
    }
    toggleTwoPlayersMode() {
        if (this.selectedLevel === TWO_PLAYERS_LEVEL) {
            this.selectedLevel = Math.min(this.unlockedLevel, Math.max(1, this.lastBotLevel));
        }
        else {
            if (this.selectedLevel !== PUZZLE_TRAINING_LEVEL) {
                this.lastBotLevel = this.selectedLevel;
            }
            this.selectedLevel = TWO_PLAYERS_LEVEL;
        }
        this.startNewMatch(true);
    }
    changeLevel(level) {
        if (level === PUZZLE_TRAINING_LEVEL) {
            if (this.selectedLevel !== TWO_PLAYERS_LEVEL && this.selectedLevel !== PUZZLE_TRAINING_LEVEL) {
                this.lastBotLevel = this.selectedLevel;
            }
            this.selectedLevel = PUZZLE_TRAINING_LEVEL;
            this.startPuzzleMode();
            return;
        }
        if (level === TWO_PLAYERS_LEVEL) {
            if (this.selectedLevel !== TWO_PLAYERS_LEVEL && this.selectedLevel !== PUZZLE_TRAINING_LEVEL) {
                this.lastBotLevel = this.selectedLevel;
            }
            this.selectedLevel = TWO_PLAYERS_LEVEL;
            this.startNewMatch(true);
            return;
        }
        if (level >= 1 && level <= this.unlockedLevel) {
            this.selectedLevel = level;
            this.lastBotLevel = level;
            this.startNewMatch(true);
        }
    }
    togglePlayerColor() {
        if (this.selectedLevel === TWO_PLAYERS_LEVEL) {
            this.orientation.toggle();
            return;
        }
        this.playerColor = this.playerColor === 'w' ? 'b' : 'w';
        this.startNewMatch(true);
    }
    syncLevelSelector() {
        if (this.selectedLevel !== TWO_PLAYERS_LEVEL &&
            this.selectedLevel !== PUZZLE_TRAINING_LEVEL &&
            this.selectedLevel > this.unlockedLevel) {
            this.selectedLevel = this.unlockedLevel;
        }
        if (this.lastBotLevel > this.unlockedLevel) {
            this.lastBotLevel = this.unlockedLevel;
        }
        this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
    }
    loadReplayGame(item) {
        this.playerColor = item.player_color === 'b' ? 'b' : 'w';
        if (item.level === TWO_PLAYERS_LEVEL) {
            this.selectedLevel = TWO_PLAYERS_LEVEL;
        }
        else {
            this.selectedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, item.level));
            this.lastBotLevel = this.selectedLevel;
        }
        const isTwo = this.selectedLevel === TWO_PLAYERS_LEVEL;
        this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
        this.toolbar.updateLevelInfo(this.selectedLevel);
        this.toolbar.updateColor(this.playerColor, isTwo);
        this.match.loadReplay(item);
    }
    syncUi() {
        this.notationRenderer.render(this.match.navigator.getRootNode(), this.match.navigator.getCurrentNodeId(), ply => (this.match.isEngineAnalysisEnabled() ? this.match.scorer.getEvalForPly(ply) : undefined));
        this.updateControls();
    }
}
//# sourceMappingURL=ChessGame.js.map