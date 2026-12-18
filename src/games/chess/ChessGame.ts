import { ChessEngineClient } from './core/ChessEngineClient.js';
import { ChessEngineCoordinator } from './core/ChessEngineCoordinator.js';
import { ChessMatchController } from './core/ChessMatchController.js';
import { PieceColor, SavedChessGame } from './core/Types.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardAnimator } from './renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { ChessToolbarElements, ChessToolbarView } from './ui/ChessToolbarView.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';

export interface ChessUiElements extends ChessToolbarElements {
  canvas: HTMLCanvasElement;
  movesListElement: HTMLElement;
  promotionOverlay: HTMLElement;
  historyOverlay: HTMLElement;
  historyListElement: HTMLElement;
  historyCloseButton: HTMLButtonElement;
}

export class ChessGame {
  private match: ChessMatchController;
  private engine: ChessEngineCoordinator;
  private toolbar: ChessToolbarView;
  private notationRenderer: MoveNotationRenderer;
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
    this.unlockedLevel = Math.min(20, Math.max(1, initialUnlockedLevel));
    this.selectedLevel = this.unlockedLevel;
    const engineClient = new ChessEngineClient();
    this.engine = new ChessEngineCoordinator(engineClient, () => this.updateControls());
    this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId =>
      this.match.navigate((r, a, l, f, c) => this.match.navigator.goToNode(nodeId, r, a, l, f, c), this.playerColor)
    );
    this.historyModal = new ChessHistoryModal(
      ui.historyOverlay,
      ui.historyListElement,
      ui.historyCloseButton,
      engineClient,
      item => this.loadReplayGame(item)
    );
    this.match = new ChessMatchController(
      new ChessBoardRenderer(ui.canvas),
      new ChessBoardAnimator(),
      this.engine,
      engineClient,
      {
        onStatus: text => this.toolbar.setStatus(text),
        onSyncUi: () => this.syncUi(),
        onLevelUnlocked: level => this.setUnlockedLevel(level),
        onMatchFinished,
        onShowPromotion: show => ui.promotionOverlay.classList.toggle('hidden', !show)
      }
    );
    this.toolbar = new ChessToolbarView(ui, {
      onLevelChange: level => this.changeLevel(level),
      onColorToggle: () => this.togglePlayerColor(),
      onNewGame: () => this.startNewMatch(),
      onAnalysisToggle: () => this.match.toggleAnalysis(this.playerColor, this.selectedLevel),
      onHintRequest: () => void this.match.requestHint(this.selectedLevel, this.toolbar.getStatus()),
      onHistoryOpen: () => void this.historyModal.open(),
      onNavFirst: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.goToFirst(r, a, l, f, c), this.playerColor),
      onNavPrev: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.stepBackward(r, a, l, f, c), this.playerColor),
      onNavNext: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.stepForward(r, a, l, f, c), this.playerColor),
      onNavLast: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.goToLast(r, a, l, f, c), this.playerColor)
    });
    this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
      onBoardPointerDown: (x, y) => this.match.handleBoardClick(x, y, this.playerColor, this.selectedLevel, this.unlockedLevel),
      onPromotionSelect: promo => this.match.completePromotion(promo, this.playerColor, this.selectedLevel, this.unlockedLevel),
      onStepBackward: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.stepBackward(r, a, l, f, c), this.playerColor),
      onStepForward: () => this.match.navigate((r, a, l, f, c) => this.match.navigator.stepForward(r, a, l, f, c), this.playerColor),
      canHandleKeyboard: () => !this.isPaused && !this.historyModal.isOpen()
    });
    this.syncLevelSelector();
  }

  public setUnlockedLevel(level: number): void {
    this.unlockedLevel = Math.min(20, Math.max(this.unlockedLevel, level));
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

  public startNewMatch(): void {
    this.historyModal.close();
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.match.startNew(this.playerColor, this.selectedLevel);
  }

  private changeLevel(level: number): void {
    if (level >= 1 && level <= this.unlockedLevel) {
      this.selectedLevel = level;
      this.startNewMatch();
    }
  }

  private togglePlayerColor(): void {
    this.playerColor = this.playerColor === 'w' ? 'b' : 'w';
    this.startNewMatch();
  }

  private syncLevelSelector(): void {
    if (this.selectedLevel > this.unlockedLevel) {
      this.selectedLevel = this.unlockedLevel;
    }
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
  }

  private loadReplayGame(item: SavedChessGame): void {
    this.playerColor = item.player_color === 'b' ? 'b' : 'w';
    this.selectedLevel = Math.min(20, Math.max(1, item.level));
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.match.loadReplay(item);
  }

  private syncUi(): void {
    this.notationRenderer.render(this.match.navigator.getRootNode(), this.match.navigator.getCurrentNodeId());
    this.updateControls();
  }

  private updateControls(): void {
    const navFlags = this.match.navigator.getNavFlags();
    this.toolbar.updateControlsState({
      isAnalysisMode: this.match.navigator.isAnalysisMode(),
      isReplayMode: this.match.navigator.isReplayMode(),
      isThinking: this.engine.isThinking(),
      atStart: navFlags.atStart,
      atEnd: navFlags.atEnd
    });
  }
}
