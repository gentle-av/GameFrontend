import { ChessBoardOrientation } from './core/ChessBoardOrientation.js';
import { ChessEngineClient } from './core/ChessEngineClient.js';
import { ChessEngineCoordinator } from './core/ChessEngineCoordinator.js';
import { MAX_CHESS_LEVEL, TWO_PLAYERS_LEVEL } from './core/ChessLevels.js';
import { ChessMatchController } from './core/ChessMatchController.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardAnimator } from './renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessAnalysisPanel } from './ui/ChessAnalysisPanel.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { ChessToolbarView } from './ui/ChessToolbarView.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';
import { ChessCapturedView } from './ui/ChessCapturedView.js';
export class ChessGame {
    constructor(ui, initialUnlockedLevel = 1, onMatchFinished) {
        this.playerColor = 'w';
        this.selectedLevel = 1;
        this.lastBotLevel = 1;
        this.unlockedLevel = 1;
        this.isPaused = false;
        this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, initialUnlockedLevel));
        this.selectedLevel = this.unlockedLevel;
        this.lastBotLevel = this.unlockedLevel;
        this.engineClient = new ChessEngineClient();
        this.engine = new ChessEngineCoordinator(this.engineClient, () => this.updateControls());
        this.orientation = new ChessBoardOrientation(side => {
            this.toolbar.updateColor(side, this.selectedLevel === TWO_PLAYERS_LEVEL);
            this.match.renderCaptured();
        });
        this.analysisPanel = new ChessAnalysisPanel(ui.analysisPanelElement, uciMove => this.match.playAnalysisUciMove(uciMove, this.playerColor, this.selectedLevel, this.unlockedLevel));
        this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId => this.match.navigate((r, a, l, f, c, two) => this.match.navigator.goToNode(nodeId, r, a, l, f, c, two), this.playerColor));
        this.historyModal = new ChessHistoryModal(ui.historyOverlay, ui.historyListElement, ui.historyCloseButton, this.engineClient, item => this.loadReplayGame(item));
        this.match = new ChessMatchController(new ChessBoardRenderer(ui.canvas), new ChessBoardAnimator(), this.orientation, this.engine, this.engineClient, new ChessCapturedView(ui.capturedTopElement, ui.capturedBottomElement), {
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
    setUnlockedLevel(level) {
        this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(this.unlockedLevel, level));
        this.syncLevelSelector();
    }
    setPaused(paused) {
        this.isPaused = paused;
        this.match.setPaused(paused);
    }
    destroy() {
        this.match.stop();
        this.inputController.destroy();
    }
    async boot() {
        this.toolbar.setStatus('Проверка незаконченной партии...');
        const active = await this.engineClient.fetchActiveSession();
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
    updateControls() {
        const navFlags = this.match.navigator.getNavFlags();
        this.toolbar.updateControlsState({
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
}
//# sourceMappingURL=ChessGame.js.map