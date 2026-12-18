import { ChessRules } from './core/ChessRules.js';
import { ChessEngineClient } from './core/ChessEngineClient.js';
import { ChessMatchEvaluator } from './core/ChessMatchEvaluator.js';
import { ChessPalette, pickRandomChessPalette } from './core/ChessTheme.js';
import { MoveTree } from './core/MoveTree.js';
import {
  ChessMove,
  GameOutcome,
  HintArrow,
  PieceColor,
  PromotionPiece,
  SavedChessGame,
  Square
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
  private matchEvaluator: ChessMatchEvaluator = new ChessMatchEvaluator();
  private moveTree: MoveTree = new MoveTree();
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
  private selectedSquare: Square | null = null;
  private legalMovesForSelected: ChessMove[] = [];
  private lastMove: ChessMove | null = null;
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private hintArrow: HintArrow | null = null;
  private savedMatchUci: string[] | null = null;
  private savedMatchSan: string[] | null = null;
  private isAnalysisMode: boolean = false;
  private isReplayMode: boolean = false;
  private isThinking: boolean = false;
  private isFinished: boolean = false;
  private isPaused: boolean = false;
  private rafId: number | null = null;
  private abortController: AbortController | null = null;
  private gameGeneration: number = 0;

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
    this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId =>
      this.navigateToNode(nodeId)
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
      onNavFirst: () => this.navigateToNode('root'),
      onNavPrev: () => this.stepBackward(),
      onNavNext: () => this.stepForward(),
      onNavLast: () => this.navigateToNode(this.moveTree.getEndOfActiveLine().id)
    });
    this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
      onBoardPointerDown: (x, y) => this.handleBoardClick(x, y),
      onPromotionSelect: promo => this.completePromotion(promo),
      onStepBackward: () => this.stepBackward(),
      onStepForward: () => this.stepForward(),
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
    this.gameGeneration += 1;
    this.abortController?.abort();
    this.inputController.destroy();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public startNewMatch(): void {
    this.resetSessionState();
    this.currentPalette = pickRandomChessPalette(this.currentPalette.id);
    this.rules.reset();
    this.moveTree.reset();
    this.animator.reset();
    this.savedMatchUci = null;
    this.savedMatchSan = null;
    this.lastMove = null;
    this.isAnalysisMode = false;
    this.isReplayMode = false;
    this.isFinished = false;
    this.historyModal.close();
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    this.syncUi();
    this.startLoop();
    if (this.playerColor === 'b') {
      this.toolbar.setStatus('Ход бота...');
      void this.triggerEngineMove(this.gameGeneration);
    } else {
      this.toolbar.setStatus('Ваш ход (Белые)');
    }
  }

  private resetSessionState(): void {
    this.gameGeneration += 1;
    this.abortController?.abort();
    this.abortController = new AbortController();
    this.isThinking = false;
    this.selectedSquare = null;
    this.legalMovesForSelected = [];
    this.pendingPromotion = null;
    this.hintArrow = null;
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
    if (this.isReplayMode) {
      return;
    }
    this.resetSessionState();
    this.animator.clearAnimation();
    if (!this.isAnalysisMode) {
      this.isAnalysisMode = true;
      const matchLine = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id);
      this.savedMatchUci = matchLine.map(n => n.uci);
      this.savedMatchSan = matchLine.map(n => n.san);
      this.toolbar.setStatus('Обдумывание: ходите за обе стороны');
      this.updateControls();
      return;
    }
    this.isAnalysisMode = false;
    const restoreUci = this.savedMatchUci ?? [];
    const restoreSan = this.savedMatchSan ?? [];
    this.savedMatchUci = null;
    this.savedMatchSan = null;
    this.moveTree.buildLinear(restoreUci, restoreSan);
    this.lastMove = this.rules.loadFromUciList(restoreUci, restoreUci.length);
    this.animator.triggerJumpFlash();
    this.syncUi();
    if (!this.isFinished && this.rules.getTurn() !== this.playerColor) {
      this.toolbar.setStatus('Бот думает...');
      void this.triggerEngineMove(this.gameGeneration);
    } else if (!this.isFinished) {
      this.updatePlayerTurnStatus();
    } else {
      this.toolbar.setStatus('Партия завершена');
    }
  }

  private async requestHintMove(): Promise<void> {
    if (this.isThinking || this.pendingPromotion || this.rules.getOutcome().status !== 'PLAYING') {
      return;
    }
    const gen = this.gameGeneration;
    this.isThinking = true;
    this.updateControls();
    const prevStatus = this.toolbar.getStatus();
    this.toolbar.setStatus('Анализ позиции...');
    const response = await this.engineClient.requestBestMove(
      Math.max(14, this.selectedLevel),
      this.rules.getUciHistory(),
      this.abortController?.signal
    );
    if (gen !== this.gameGeneration) {
      return;
    }
    this.isThinking = false;
    this.updateControls();
    if (!response.ok || !response.move) {
      this.toolbar.setStatus(prevStatus);
      return;
    }
    const parsed = this.rules.parseUciToSquares(response.move);
    if (parsed) {
      this.hintArrow = { from: parsed.from, to: parsed.to };
    }
    this.toolbar.setStatus(`Подсказка: ${response.move}`);
  }

  private stepBackward(): void {
    const parentId = this.moveTree.getParentId();
    if (parentId !== null) {
      this.navigateToNode(parentId);
    }
  }

  private stepForward(): void {
    const nextId = this.moveTree.getNextChildId();
    if (nextId !== null) {
      this.navigateToNode(nextId);
    }
  }

  private navigateToNode(targetNodeId: string): void {
    const prevLastMove = this.lastMove;
    const transition = this.moveTree.selectNode(targetNodeId);
    if (!transition.changed) {
      return;
    }
    this.selectedSquare = null;
    this.legalMovesForSelected = [];
    this.pendingPromotion = null;
    this.hintArrow = null;
    this.promotionOverlay.classList.add('hidden');
    const uciSeq = transition.line.map(n => n.uci);
    this.lastMove = this.rules.loadFromUciList(uciSeq, uciSeq.length);
    if (transition.isStepForward && this.lastMove) {
      const piece = this.rules.getPiece(this.lastMove.to.file, this.lastMove.to.rank);
      if (piece) {
        this.animator.animateMove(piece, this.lastMove, 145);
      }
    } else if (transition.isStepBackward && prevLastMove) {
      this.animator.animateUndoMove(this.rules, prevLastMove, 145);
    } else {
      this.animator.triggerJumpFlash();
    }
    this.syncUi();
    this.updateNavigationStatus(transition.line.length);
  }

  private updateNavigationStatus(currentPly: number): void {
    const totalPlies = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id).length;
    if (this.isReplayMode) {
      this.toolbar.setStatus(`Просмотр партии: ход ${currentPly} из ${totalPlies}`);
    } else if (!this.moveTree.isAtEndOfActiveLine()) {
      this.toolbar.setStatus(`Просмотр хода ${currentPly}/${totalPlies}`);
    } else if (this.isAnalysisMode) {
      const turnName = this.rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      this.toolbar.setStatus(`Обдумывание: ход ${turnName}`);
    } else if (!this.isFinished) {
      this.updatePlayerTurnStatus();
    }
  }

  private handleBoardClick(clientX: number, clientY: number): void {
    if (this.isPaused || this.isThinking || this.pendingPromotion || this.isReplayMode) {
      return;
    }
    const canInteract =
      this.isAnalysisMode ||
      (!this.isFinished &&
        this.moveTree.isAtEndOfActiveLine() &&
        this.rules.getTurn() === this.playerColor);
    if (!canInteract) {
      return;
    }
    const sq = this.renderer.getSquareFromClient(clientX, clientY, this.playerColor === 'b');
    if (!sq) {
      return;
    }
    if (this.selectedSquare) {
      const matchingMoves = this.legalMovesForSelected.filter(
        m => m.to.file === sq.file && m.to.rank === sq.rank
      );
      if (matchingMoves.length > 0) {
        if (matchingMoves.some(m => m.promotion !== undefined)) {
          this.pendingPromotion = { from: this.selectedSquare, to: sq };
          this.promotionOverlay.classList.remove('hidden');
          return;
        }
        this.executeBoardMove(matchingMoves[0]);
        return;
      }
    }
    const piece = this.rules.getPiece(sq.file, sq.rank);
    const allowedColor = this.isAnalysisMode ? this.rules.getTurn() : this.playerColor;
    if (piece && piece.color === allowedColor) {
      this.selectedSquare = sq;
      this.legalMovesForSelected = this.rules.getLegalMovesForSquare(sq.file, sq.rank);
    } else {
      this.selectedSquare = null;
      this.legalMovesForSelected = [];
    }
  }

  private completePromotion(promo: PromotionPiece): void {
    if (!this.pendingPromotion) {
      return;
    }
    const { from, to } = this.pendingPromotion;
    this.pendingPromotion = null;
    this.promotionOverlay.classList.add('hidden');
    this.executeBoardMove({ from, to, promotion: promo });
  }

  private executeBoardMove(move: ChessMove): void {
    const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
    if (!movingPiece || !this.rules.makeMove(move)) {
      return;
    }
    this.recordLatestMoveInTree();
    this.selectedSquare = null;
    this.legalMovesForSelected = [];
    this.hintArrow = null;
    this.lastMove = move;
    this.animator.animateMove(movingPiece, move, 170);
    this.syncUi();
    const outcome = this.rules.getOutcome();
    if (this.isAnalysisMode) {
      this.updateAnalysisOutcomeStatus(outcome);
      return;
    }
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome);
      return;
    }
    this.toolbar.setStatus('Бот думает...');
    void this.triggerEngineMove(this.gameGeneration);
  }

  private async triggerEngineMove(gen: number): Promise<void> {
    this.isThinking = true;
    this.updateControls();
    const response = await this.engineClient.requestBestMove(
      this.selectedLevel,
      this.rules.getUciHistory(),
      this.abortController?.signal
    );
    if (gen !== this.gameGeneration) {
      return;
    }
    this.isThinking = false;
    this.updateControls();
    if (!response.ok || !response.move) {
      if (response.error !== 'ABORTED') {
        this.toolbar.setStatus(`Ошибка: ${response.error ?? 'нет ответа'}`);
      }
      return;
    }
    const fromFile = response.move.charCodeAt(0) - 97;
    const fromRank = response.move.charCodeAt(1) - 49;
    const botPiece = this.rules.getPiece(fromFile, fromRank);
    const applied = this.rules.makeUciMove(response.move);
    if (!applied) {
      this.toolbar.setStatus(`Некорректный ход движка: ${response.move}`);
      return;
    }
    this.recordLatestMoveInTree();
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
    this.updatePlayerTurnStatus();
  }

  private recordLatestMoveInTree(): void {
    const uciHistory = this.rules.getUciHistory();
    const sanHistory = this.rules.getSanHistory();
    this.moveTree.appendOrSelect(
      uciHistory[uciHistory.length - 1],
      sanHistory[sanHistory.length - 1]
    );
  }

  private updateAnalysisOutcomeStatus(outcome: GameOutcome): void {
    if (outcome.status === 'CHECKMATE') {
      this.toolbar.setStatus(`Обдумывание: Мат (${outcome.winner === 'w' ? 'Белые' : 'Чёрные'})`);
    } else if (outcome.status !== 'PLAYING') {
      this.toolbar.setStatus('Обдумывание: Ничья');
    } else {
      const turnName = this.rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      const checkTag = this.rules.isInCheck(this.rules.getTurn()) ? ' • ШАХ!' : '';
      this.toolbar.setStatus(`Обдумывание: ход ${turnName}${checkTag}`);
    }
  }

  private updatePlayerTurnStatus(): void {
    if (this.rules.getTurn() !== this.playerColor) {
      this.toolbar.setStatus('Бот думает...');
      return;
    }
    const checkSuffix = this.rules.isInCheck(this.playerColor) ? ' • ШАХ!' : '';
    this.toolbar.setStatus(`Ваш ход${checkSuffix}`);
  }

  private finishMatch(outcome: Exclude<GameOutcome, { status: 'PLAYING' }>): void {
    this.isFinished = true;
    this.updateControls();
    const uciMoves = this.rules.getUciHistory();
    const sanMoves = this.rules.getSanHistory();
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
        san_moves: sanMoves.join(' ')
      });
    }
  }

  private loadReplayGame(item: SavedChessGame): void {
    this.resetSessionState();
    this.isReplayMode = true;
    this.isAnalysisMode = false;
    this.savedMatchUci = null;
    this.savedMatchSan = null;
    this.isFinished = true;
    this.playerColor = item.player_color === 'b' ? 'b' : 'w';
    this.selectedLevel = Math.min(20, Math.max(1, item.level));
    this.toolbar.renderLevels(this.unlockedLevel, this.selectedLevel);
    this.toolbar.updateLevelInfo(this.selectedLevel);
    this.toolbar.updateColor(this.playerColor);
    const uciTokens = item.uci_moves.trim().split(/\s+/).filter(Boolean);
    this.rules.loadFromUciList(uciTokens);
    const fullUci = this.rules.getUciHistory();
    const fullSan = this.rules.getSanHistory();
    this.moveTree.buildLinear(fullUci, fullSan);
    this.moveTree.selectNode('root');
    this.lastMove = this.rules.loadFromUciList(fullUci, 0);
    this.animator.triggerJumpFlash();
    this.syncUi();
    this.toolbar.setStatus(`Просмотр партии (Ур. ${item.level}): используйте < >`);
  }

  private syncUi(): void {
    this.notationRenderer.render(this.moveTree.getRoot(), this.moveTree.getCurrentNodeId());
    this.updateControls();
  }

  private updateControls(): void {
    this.toolbar.updateControlsState({
      isAnalysisMode: this.isAnalysisMode,
      isReplayMode: this.isReplayMode,
      isThinking: this.isThinking,
      atStart: this.moveTree.getCurrentNodeId() === 'root',
      atEnd: this.moveTree.isAtEndOfActiveLine()
    });
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const tick = (now: number): void => {
      this.renderer.render(
        this.rules,
        this.selectedSquare,
        this.legalMovesForSelected,
        this.lastMove,
        this.animator.getAnimation(),
        this.animator.getJumpFlashStart(),
        this.playerColor === 'b',
        this.currentPalette,
        this.hintArrow,
        this.isAnalysisMode || this.isReplayMode,
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
