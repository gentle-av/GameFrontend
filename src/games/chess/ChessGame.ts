import { ChessBoardSelection } from './core/ChessBoardSelection.js';
import { ChessEngineClient } from './core/ChessEngineClient.js';
import { ChessEngineCoordinator } from './core/ChessEngineCoordinator.js';
import { ChessMatchEvaluator } from './core/ChessMatchEvaluator.js';
import { ChessRules } from './core/ChessRules.js';
import { ChessSessionNavigator, NavigationOutcome } from './core/ChessSessionNavigator.js';
import { ChessStatusFormatter } from './core/ChessStatusFormatter.js';
import { ChessPalette, pickRandomChessPalette } from './core/ChessTheme.js';
import {
  ChessMove,
  GameOutcome,
  HintArrow,
  PieceColor,
  PromotionPiece,
  SavedChessGame
} from './core/Types.js';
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
  private rules: ChessRules = new ChessRules();
  private renderer: ChessBoardRenderer;
  private animator: ChessBoardAnimator = new ChessBoardAnimator();
  private engineClient: ChessEngineClient = new ChessEngineClient();
  private engine: ChessEngineCoordinator;
  private matchEvaluator: ChessMatchEvaluator = new ChessMatchEvaluator();
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
  private navigator: ChessSessionNavigator = new ChessSessionNavigator();
  private selection: ChessBoardSelection = new ChessBoardSelection();
  private toolbar: ChessToolbarView;
  private notationRenderer: MoveNotationRenderer;
  private historyModal: ChessHistoryModal;
  private inputController: ChessInputController;
  private promotionOverlay: HTMLElement;
  private onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
  private playerColor: PieceColor = 'w';
  private selectedLevel: number = 1;
  private unlockedLevel: number = 1;
  private currentPalette: ChessPalette = pickRandomChessPalette();
  private lastMove: ChessMove | null = null;
  private hintArrow: HintArrow | null = null;
  private isFinished: boolean = false;
  private isPaused: boolean = false;
  private rafId: number | null = null;

  constructor(
    ui: ChessUiElements,
    initialUnlockedLevel: number = 1,
    onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void
  ) {
    this.unlockedLevel = Math.min(20, Math.max(1, initialUnlockedLevel));
    this.selectedLevel = this.unlockedLevel;
    this.onMatchFinished = onMatchFinished;
    this.promotionOverlay = ui.promotionOverlay;
    this.renderer = new ChessBoardRenderer(ui.canvas);
    this.engine = new ChessEngineCoordinator(this.engineClient, () => this.updateControls());
    this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId =>
      this.applyNavigation(
        this.navigator.goToNode(
          nodeId,
          this.rules,
          this.animator,
          this.lastMove,
          this.isFinished,
          this.playerColor
        )
      )
    );
    this.historyModal = new ChessHistoryModal(
      ui.historyOverlay,
      ui.historyListElement,
      ui.historyCloseButton,
      this.engineClient,
      item => this.loadReplayGame(item)
    );
    this.toolbar = new ChessToolbarView(ui, {
      onLevelChange: level => this.changeLevel(level),
      onColorToggle: () => this.togglePlayerColor(),
      onNewGame: () => this.startNewMatch(),
      onAnalysisToggle: () => this.toggleAnalysisMode(),
      onHintRequest: () => void this.requestHintMove(),
      onHistoryOpen: () => void this.historyModal.open(),
      onNavFirst: () =>
        this.applyNavigation(
          this.navigator.goToFirst(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        ),
      onNavPrev: () =>
        this.applyNavigation(
          this.navigator.stepBackward(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        ),
      onNavNext: () =>
        this.applyNavigation(
          this.navigator.stepForward(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        ),
      onNavLast: () =>
        this.applyNavigation(
          this.navigator.goToLast(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        )
    });
    this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
      onBoardPointerDown: (x, y) => this.handleBoardClick(x, y),
      onPromotionSelect: promo => this.completePromotion(promo),
      onStepBackward: () =>
        this.applyNavigation(
          this.navigator.stepBackward(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        ),
      onStepForward: () =>
        this.applyNavigation(
          this.navigator.stepForward(
            this.rules,
            this.animator,
            this.lastMove,
            this.isFinished,
            this.playerColor
          )
        ),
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
  }

  public destroy(): void {
    this.engine.cancelPending();
    this.inputController.destroy();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public startNewMatch(): void {
    this.clearTransientState();
    this.currentPalette = pickRandomChessPalette(this.currentPalette.id);
    this.rules.reset();
    this.navigator.reset();
    this.animator.reset();
    this.lastMove = null;
    this.isFinished = false;
    this.historyModal.close();
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.syncUi();
    this.startLoop();
    if (this.playerColor === 'b') {
      this.toolbar.setStatus('Ход бота...');
      void this.triggerEngineMove();
    } else {
      this.toolbar.setStatus('Ваш ход (Белые)');
    }
  }

  private clearTransientState(): void {
    this.engine.cancelPending();
    this.hintArrow = null;
    this.selection.clear();
    this.promotionOverlay.classList.add('hidden');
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

  private toggleAnalysisMode(): void {
    this.clearTransientState();
    const res = this.navigator.toggleAnalysis(this.rules, this.animator);
    if (!res) {
      return;
    }
    if (res.entered) {
      this.toolbar.setStatus('Обдумывание: ходите за обе стороны');
      this.updateControls();
      return;
    }
    this.lastMove = res.lastMove;
    this.syncUi();
    if (this.isFinished) {
      this.toolbar.setStatus('Партия завершена');
    } else if (this.rules.getTurn() !== this.playerColor) {
      this.toolbar.setStatus('Бот думает...');
      void this.triggerEngineMove();
    } else {
      this.toolbar.setStatus(this.statusFormatter.formatPlayerTurn(this.rules, this.playerColor));
    }
  }

  private applyNavigation(outcome: NavigationOutcome): void {
    if (!outcome.changed) {
      return;
    }
    this.selection.clear();
    this.hintArrow = null;
    this.promotionOverlay.classList.add('hidden');
    this.lastMove = outcome.lastMove;
    this.syncUi();
    if (outcome.statusText !== null) {
      this.toolbar.setStatus(outcome.statusText);
    }
  }

  private async requestHintMove(): Promise<void> {
    if (
      this.engine.isThinking() ||
      this.selection.isPromoting() ||
      this.rules.getOutcome().status !== 'PLAYING'
    ) {
      return;
    }
    const prevStatus = this.toolbar.getStatus();
    this.toolbar.setStatus('Анализ позиции...');
    const res = await this.engine.requestMove(
      Math.max(14, this.selectedLevel),
      this.rules.getUciHistory()
    );
    if (res.cancelled) {
      return;
    }
    if (!res.move) {
      this.toolbar.setStatus(prevStatus);
      return;
    }
    const parsed = this.rules.parseUciToSquares(res.move);
    if (parsed) {
      this.hintArrow = { from: parsed.from, to: parsed.to };
    }
    this.toolbar.setStatus(`Подсказка: ${res.move}`);
  }

  private handleBoardClick(clientX: number, clientY: number): void {
    if (this.isPaused || this.engine.isThinking() || this.selection.isPromoting()) {
      return;
    }
    if (!this.navigator.canPlayerMove(this.isFinished, this.rules.getTurn(), this.playerColor)) {
      return;
    }
    const sq = this.renderer.getSquareFromClient(clientX, clientY, this.playerColor === 'b');
    if (!sq) {
      return;
    }
    const allowedColor = this.navigator.isAnalysisMode() ? this.rules.getTurn() : this.playerColor;
    const action = this.selection.selectSquare(this.rules, sq, allowedColor);
    if (action.type === 'PROMOTION_REQUIRED') {
      this.promotionOverlay.classList.remove('hidden');
    } else if (action.type === 'MOVE') {
      this.executeBoardMove(action.move);
    }
  }

  private completePromotion(promo: PromotionPiece): void {
    const move = this.selection.resolvePromotion(promo);
    this.promotionOverlay.classList.add('hidden');
    if (move) {
      this.executeBoardMove(move);
    }
  }

  private executeBoardMove(move: ChessMove): void {
    const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
    if (!movingPiece || !this.rules.makeMove(move)) {
      return;
    }
    this.navigator.recordLatestMove(this.rules);
    this.selection.clear();
    this.hintArrow = null;
    this.lastMove = move;
    this.animator.animateMove(movingPiece, move, 170);
    this.syncUi();
    const outcome = this.rules.getOutcome();
    if (this.navigator.isAnalysisMode()) {
      this.toolbar.setStatus(this.statusFormatter.formatAnalysisOutcome(this.rules, outcome));
      return;
    }
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome);
      return;
    }
    this.toolbar.setStatus('Бот думает...');
    void this.triggerEngineMove();
  }

  private async triggerEngineMove(): Promise<void> {
    const res = await this.engine.requestMove(this.selectedLevel, this.rules.getUciHistory());
    if (res.cancelled) {
      return;
    }
    if (!res.move) {
      this.toolbar.setStatus(`Ошибка: ${res.error ?? 'нет ответа'}`);
      return;
    }
    const botPiece = this.rules.getPiece(
      res.move.charCodeAt(0) - 97,
      res.move.charCodeAt(1) - 49
    );
    const applied = this.rules.makeUciMove(res.move);
    if (!applied) {
      this.toolbar.setStatus(`Некорректный ход движка: ${res.move}`);
      return;
    }
    this.navigator.recordLatestMove(this.rules);
    this.hintArrow = null;
    this.lastMove = applied;
    if (botPiece) {
      this.animator.animateMove(botPiece, applied, 190);
    }
    this.syncUi();
    const outcome = this.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome);
      return;
    }
    this.toolbar.setStatus(this.statusFormatter.formatPlayerTurn(this.rules, this.playerColor));
  }

  private finishMatch(outcome: Exclude<GameOutcome, { status: 'PLAYING' }>): void {
    this.isFinished = true;
    this.updateControls();
    const uciMoves = this.rules.getUciHistory();
    const evaluated = this.matchEvaluator.evaluate(
      outcome,
      this.playerColor,
      this.selectedLevel,
      this.unlockedLevel,
      uciMoves.length
    );
    if (evaluated.nextUnlockedLevel > this.unlockedLevel) {
      this.unlockedLevel = evaluated.nextUnlockedLevel;
      this.syncLevelSelector();
    }
    this.toolbar.setStatus(evaluated.statusText);
    this.onMatchFinished?.(evaluated.score, this.unlockedLevel, evaluated.movesCount);
    if (uciMoves.length > 0) {
      void this.engineClient.saveGameRecord({
        level: this.selectedLevel,
        player_color: this.playerColor,
        result: evaluated.resultCode,
        score: evaluated.score,
        moves_count: evaluated.movesCount,
        uci_moves: uciMoves.join(' '),
        san_moves: this.rules.getSanHistory().join(' ')
      });
    }
  }

  private loadReplayGame(item: SavedChessGame): void {
    this.clearTransientState();
    this.isFinished = true;
    this.playerColor = item.player_color === 'b' ? 'b' : 'w';
    this.selectedLevel = Math.min(20, Math.max(1, item.level));
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.lastMove = this.navigator.loadReplay(item, this.rules, this.animator);
    this.syncUi();
    this.toolbar.setStatus(`Просмотр партии (Ур. ${item.level}): используйте < >`);
  }

  private syncUi(): void {
    this.notationRenderer.render(this.navigator.getRootNode(), this.navigator.getCurrentNodeId());
    this.updateControls();
  }

  private updateControls(): void {
    const navFlags = this.navigator.getNavFlags();
    this.toolbar.updateControlsState({
      isAnalysisMode: this.navigator.isAnalysisMode(),
      isReplayMode: this.navigator.isReplayMode(),
      isThinking: this.engine.isThinking(),
      atStart: navFlags.atStart,
      atEnd: navFlags.atEnd
    });
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const tick = (now: number): void => {
      this.renderer.render(
        this.rules,
        this.selection.getSelectedSquare(),
        this.selection.getLegalMoves(),
        this.lastMove,
        this.animator.getAnimation(),
        this.animator.getJumpFlashStart(),
        this.playerColor === 'b',
        this.currentPalette,
        this.hintArrow,
        this.navigator.isAnalysisOrReplay(),
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
