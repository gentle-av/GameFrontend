import { ChessEngineClient } from './core/ChessEngineClient.js';
import { ChessEngineCoordinator } from './core/ChessEngineCoordinator.js';
import { MAX_CHESS_LEVEL } from './core/ChessLevels.js';
import { ChessMatchController } from './core/ChessMatchController.js';
import { PieceColor, SavedChessGame } from './core/Types.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardAnimator } from './renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessAnalysisPanel } from './ui/ChessAnalysisPanel.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { ChessToolbarElements, ChessToolbarView } from './ui/ChessToolbarView.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';

export interface ChessUiElements extends ChessToolbarElements {
  canvas: HTMLCanvasElement;
  movesListElement: HTMLElement;
  analysisPanelElement: HTMLElement;
  promotionOverlay: HTMLElement;
  historyOverlay: HTMLElement;
  historyListElement: HTMLElement;
  historyCloseButton: HTMLButtonElement;
}

export class ChessGame {
  private match: ChessMatchController;
  private engine: ChessEngineCoordinator;
  private engineClient: ChessEngineClient;
  private toolbar: ChessToolbarView;
  private notationRenderer: MoveNotationRenderer;
  private analysisPanel: ChessAnalysisPanel;
  private historyModal: ChessHistoryModal;
  private inputController: ChessInputController;
  private playerColor: PieceColor = 'w';
  private selectedLevel: number = 1;
  private unlockedLevel: number = 1;
  private isPaused: boolean = false;

  constructor(
    ui: ChessUiElements,
    initialUnlockedLevel: number = 1,
    onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void
  ) {
    this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, initialUnlockedLevel));
    this.selectedLevel = this.unlockedLevel;
    this.engineClient = new ChessEngineClient();
    this.engine = new ChessEngineCoordinator(this.engineClient, () => this.updateControls());
    this.analysisPanel = new ChessAnalysisPanel(ui.analysisPanelElement, uciMove =>
      this.match.playAnalysisUciMove(uciMove, this.playerColor, this.selectedLevel, this.unlockedLevel)
    );
    this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId =>
      this.match.navigate(
        (r, a, l, f, c) => this.match.navigator.goToNode(nodeId, r, a, l, f, c),
        this.playerColor
      )
    );
    this.historyModal = new ChessHistoryModal(
      ui.historyOverlay,
      ui.historyListElement,
      ui.historyCloseButton,
      this.engineClient,
      item => this.loadReplayGame(item)
    );
    this.match = new ChessMatchController(
      new ChessBoardRenderer(ui.canvas),
      new ChessBoardAnimator(),
      this.engine,
      this.engineClient,
      {
        onStatus: text => this.toolbar.setStatus(text),
        onSyncUi: () => this.syncUi(),
        onScoreChanged: (score, delta) => this.toolbar.updateMoveScore(score, delta),
        onLevelUnlocked: level => this.setUnlockedLevel(level),
        onMatchFinished,
        onShowPromotion: show => ui.promotionOverlay.classList.toggle('hidden', !show),
        onAnalysisLoading: (historySan, playedSan, playedEval) =>
          this.analysisPanel.setLoading(historySan, playedSan, playedEval),
        onAnalysisResult: (lines, historySan, bestSan, playedSan, playedEval, error) =>
          this.analysisPanel.render(lines, historySan, bestSan, playedSan, playedEval, error),
        onAnalysisClear: () => this.analysisPanel.setVisible(false)
      }
    );
    this.toolbar = new ChessToolbarView(ui, {
      onLevelChange: level => this.changeLevel(level),
      onColorToggle: () => this.togglePlayerColor(),
      onNewGame: () => this.startNewMatch(true),
      onAnalysisToggle: () => this.match.toggleAnalysis(this.playerColor, this.selectedLevel),
      onEngineAnalysisToggle: () => this.match.toggleEngineAnalysis(),
      onHintRequest: () =>
        void this.match.requestHint(this.selectedLevel, this.toolbar.getStatus()),
      onResign: () => this.match.resign(this.playerColor, this.selectedLevel, this.unlockedLevel),
      onHistoryOpen: () => void this.historyModal.open(),
      onNavFirst: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.goToFirst(r, a, l, f, c),
          this.playerColor
        ),
      onNavPrev: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.stepBackward(r, a, l, f, c),
          this.playerColor
        ),
      onNavNext: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.stepForward(r, a, l, f, c),
          this.playerColor
        ),
      onNavLast: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.goToLast(r, a, l, f, c),
          this.playerColor
        )
    });
    this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
      onBoardPointerDown: (x, y) =>
        this.match.handleBoardClick(x, y, this.playerColor, this.selectedLevel, this.unlockedLevel),
      onPromotionSelect: promo =>
        this.match.completePromotion(promo, this.playerColor, this.selectedLevel, this.unlockedLevel),
      onStepBackward: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.stepBackward(r, a, l, f, c),
          this.playerColor
        ),
      onStepForward: () =>
        this.match.navigate(
          (r, a, l, f, c) => this.match.navigator.stepForward(r, a, l, f, c),
          this.playerColor
        ),
      canHandleKeyboard: () => !this.isPaused && !this.historyModal.isOpen()
    });
    this.syncLevelSelector();
  }

  public setUnlockedLevel(level: number): void {
    this.unlockedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(this.unlockedLevel, level));
    this.syncLevelSelector();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.match.setPaused(paused);
  }

  public destroy(): void {
    this.match.stop();
    this.inputController.destroy();
  }

  public async boot(): Promise<void> {
    this.toolbar.setStatus('Проверка незаконченной партии...');
    const active = await this.engineClient.fetchActiveSession();
    if (active && active.uci_moves.trim().length > 0) {
      this.playerColor = active.player_color === 'b' ? 'b' : 'w';
      this.selectedLevel = Math.min(this.unlockedLevel, Math.max(1, active.level));
      this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
      this.toolbar.updateLevelInfo(this.selectedLevel);
      this.toolbar.updateColor(this.playerColor);
      this.match.resumeSession(active, this.unlockedLevel);
      return;
    }
    this.startNewMatch(false);
  }

  public startNewMatch(abandonPrevious: boolean = true): void {
    this.historyModal.close();
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.match.startNew(this.playerColor, this.selectedLevel, abandonPrevious);
  }

  private changeLevel(level: number): void {
    if (level >= 1 && level <= this.unlockedLevel) {
      this.selectedLevel = level;
      this.startNewMatch(true);
    }
  }

  private togglePlayerColor(): void {
    this.playerColor = this.playerColor === 'w' ? 'b' : 'w';
    this.startNewMatch(true);
  }

  private syncLevelSelector(): void {
    if (this.selectedLevel > this.unlockedLevel) {
      this.selectedLevel = this.unlockedLevel;
    }
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
  }

  private loadReplayGame(item: SavedChessGame): void {
    this.playerColor = item.player_color === 'b' ? 'b' : 'w';
    this.selectedLevel = Math.min(MAX_CHESS_LEVEL, Math.max(1, item.level));
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.match.loadReplay(item);
  }

  private syncUi(): void {
    this.notationRenderer.render(
      this.match.navigator.getRootNode(),
      this.match.navigator.getCurrentNodeId(),
      ply => (this.match.isEngineAnalysisEnabled() ? this.match.scorer.getEvalForPly(ply) : undefined)
    );
    this.updateControls();
  }

  private updateControls(): void {
    const navFlags = this.match.navigator.getNavFlags();
    this.toolbar.updateControlsState({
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
