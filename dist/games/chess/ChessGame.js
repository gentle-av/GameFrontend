import { ApiClient } from '../../core/http/ApiClient.js';
import { ChessEngineApiClient } from './api/ChessEngineApiClient.js';
import { ChessSessionApiClient } from './api/ChessSessionApiClient.js';
import { ChessBoardOrientation } from './core/ChessBoardOrientation.js';
import { ChessEngineCoordinator } from './controllers/ChessEngineCoordinator.js';
import { ChessMatchController } from './controllers/ChessMatchController.js';
import { MAX_CHESS_LEVEL, TWO_PLAYERS_LEVEL } from './core/ChessLevels.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardAnimator } from './renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessAnalysisPanel } from './ui/ChessAnalysisPanel.js';
import { ChessCapturedView } from './ui/ChessCapturedView.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { ChessToolbarView } from './ui/ChessToolbarView.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';
export class ChessGame {
    constructor(ui, initialUnlockedLevel = 1, onMatchFinished) {
        this.playerColor = 'w';
        this.selectedLevel = 1;
        this.lastBotLevel = 1;
        this.unlockedLevel = 1;
        this.isPaused = false;
        this.pvpService = null;
        this.currentUserId = 0;
        this.pvpUnsubscribe = null;
        this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, initialUnlockedLevel));
        this.selectedLevel = this.unlockedLevel;
        this.lastBotLevel = this.unlockedLevel;
        const api = new ApiClient();
        const engineApi = new ChessEngineApiClient(api);
        this.sessionApi = new ChessSessionApiClient(api);
        this.engine = new ChessEngineCoordinator(engineApi, () => this.updateControls());
        this.orientation = new ChessBoardOrientation(side => {
            this.toolbar.updateColor(side, this.selectedLevel === TWO_PLAYERS_LEVEL);
            this.match.renderCaptured();
        });
        this.analysisPanel = new ChessAnalysisPanel(ui.analysisPanelElement, uciMove => this.match.playAnalysisUciMove(uciMove, this.playerColor, this.selectedLevel, this.unlockedLevel));
        this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToNode(nodeId, r, a, l, f, c, two), this.playerColor));
        this.historyModal = new ChessHistoryModal(ui.historyOverlay, ui.historyListElement, ui.historyCloseButton, this.sessionApi, item => this.loadReplayGame(item));
        this.match = new ChessMatchController(new ChessBoardRenderer(ui.canvas), new ChessBoardAnimator(), this.orientation, this.engine, engineApi, this.sessionApi, new ChessCapturedView(ui.capturedTopElement, ui.capturedBottomElement), {
            onStatus: text => this.toolbar.setStatus(text),
            onSyncUi: () => this.syncUi(),
            onScoreChanged: (score, delta) => this.toolbar.updateMoveScore(score, delta),
            onLevelUnlocked: level => this.setUnlockedLevel(level),
            onMatchFinished,
            onShowPromotion: show => ui.promotionOverlay.classList.toggle('hidden', !show),
            onAnalysisLoading: (historySan, playedSan, playedEval) => this.analysisPanel.setLoading(historySan, playedSan, playedEval),
            onAnalysisResult: (lines, historySan, bestSan, playedSan, playedEval, error) => this.analysisPanel.render(lines, historySan, bestSan, playedSan, playedEval, error),
            onAnalysisClear: () => this.analysisPanel.setVisible(false)
        });
        this.toolbar = new ChessToolbarView(ui, {
            onLevelChange: level => this.changeLevel(level),
            onPvpSwitch: () => this.handlePvpSwitch(),
            onTwoPlayersToggle: () => this.toggleTwoPlayersMode(),
            onColorToggle: () => this.togglePlayerColor(),
            onNewGame: () => this.startNewMatch(true),
            onAnalysisToggle: () => this.match.toggleAnalysis(this.playerColor, this.selectedLevel),
            onEngineAnalysisToggle: () => this.match.toggleEngineAnalysis(),
            onHintRequest: () => void this.match.requestHint(this.selectedLevel === TWO_PLAYERS_LEVEL ? 20 : this.selectedLevel, this.toolbar.getStatus()),
            onResign: () => this.match.resign(this.playerColor, this.selectedLevel, this.unlockedLevel),
            onHistoryOpen: () => void this.historyModal.open(),
            onNavFirst: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToFirst(r, a, l, f, c, two), this.playerColor),
            onNavPrev: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepBackward(r, a, l, f, c, two), this.playerColor),
            onNavNext: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepForward(r, a, l, f, c, two), this.playerColor),
            onNavLast: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToLast(r, a, l, f, c, two), this.playerColor)
        });
        this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
            onBoardPointerDown: (x, y) => this.match.handleBoardClick(x, y, this.playerColor, this.selectedLevel, this.unlockedLevel),
            onPromotionSelect: promo => this.match.completePromotion(promo, this.playerColor, this.selectedLevel, this.unlockedLevel),
            onStepBackward: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepBackward(r, a, l, f, c, two), this.playerColor),
            onStepForward: () => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.stepForward(r, a, l, f, c, two), this.playerColor),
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
        const active = await this.sessionApi.fetchActiveSession();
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
        const isTwo = this.selectedLevel === TWO_PLAYERS_LEVEL;
        this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
        this.toolbar.updateLevelInfo(this.selectedLevel);
        this.toolbar.updateColor(isTwo ? 'w' : this.playerColor, isTwo);
        this.match.startNew(this.playerColor, this.selectedLevel, abandonPrevious);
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
            isPvpMode: isPvp,
            isTwoPlayers: this.selectedLevel === TWO_PLAYERS_LEVEL,
            isAnalysisMode: this.match.navigator.isAnalysisMode(),
            isEngineAnalysisEnabled: this.match.isEngineAnalysisEnabled(),
            isReplayMode: this.match.navigator.isReplayMode(),
            isThinking: this.engine.isThinking(),
            isFinished: this.match.isFinished(),
            hasMoves: this.match.hasMoves(),
            atStart: navFlags.atStart,
            atEnd: navFlags.atEnd
        });
    }
    toggleTwoPlayersMode() {
        if (this.selectedLevel === TWO_PLAYERS_LEVEL) {
            this.selectedLevel = Math.min(this.unlockedLevel, Math.max(1, this.lastBotLevel));
        }
        else {
            this.lastBotLevel = this.selectedLevel;
            this.selectedLevel = TWO_PLAYERS_LEVEL;
        }
        this.startNewMatch(true);
    }
    changeLevel(level) {
        if (level === TWO_PLAYERS_LEVEL) {
            if (this.selectedLevel !== TWO_PLAYERS_LEVEL) {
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
        if (this.selectedLevel !== TWO_PLAYERS_LEVEL && this.selectedLevel > this.unlockedLevel) {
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