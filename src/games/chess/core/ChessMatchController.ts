import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from '../renderers/ChessBoardRenderer.js';
import { ChessBoardSelection } from './ChessBoardSelection.js';
import { ChessEngineClient } from './ChessEngineClient.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { ChessMatchEvaluator } from './ChessMatchEvaluator.js';
import { ChessRules } from './ChessRules.js';
import { ChessSessionNavigator } from './ChessSessionNavigator.js';
import { ChessStatusFormatter } from './ChessStatusFormatter.js';
import { ChessPalette, pickRandomChessPalette } from './ChessTheme.js';
import { ChessMove, GameOutcome, HintArrow, PieceColor, PromotionPiece, SavedChessGame, Square } from './Types.js';

export interface MatchCallbacks {
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onLevelUnlocked: (unlockedLevel: number) => void;
  onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
  onShowPromotion: (show: boolean) => void;
}

export class ChessMatchController {
  public readonly rules: ChessRules = new ChessRules();
  public readonly navigator: ChessSessionNavigator = new ChessSessionNavigator();
  public readonly selection: ChessBoardSelection = new ChessBoardSelection();
  private animator: ChessBoardAnimator;
  private renderer: ChessBoardRenderer;
  private engine: ChessEngineCoordinator;
  private engineClient: ChessEngineClient;
  private evaluator: ChessMatchEvaluator = new ChessMatchEvaluator();
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
  private callbacks: MatchCallbacks;
  private palette: ChessPalette = pickRandomChessPalette();
  private lastMove: ChessMove | null = null;
  private hintArrow: HintArrow | null = null;
  private isFinished: boolean = false;
  private isPaused: boolean = false;
  private rafId: number | null = null;

  constructor(
    renderer: ChessBoardRenderer,
    animator: ChessBoardAnimator,
    engine: ChessEngineCoordinator,
    engineClient: ChessEngineClient,
    callbacks: MatchCallbacks
  ) {
    this.renderer = renderer;
    this.animator = animator;
    this.engine = engine;
    this.engineClient = engineClient;
    this.callbacks = callbacks;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public stop(): void {
    this.engine.cancelPending();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public clearTransient(): void {
    this.engine.cancelPending();
    this.hintArrow = null;
    this.selection.clear();
    this.callbacks.onShowPromotion(false);
  }

  public startNew(playerColor: PieceColor, selectedLevel: number): void {
    this.clearTransient();
    this.palette = pickRandomChessPalette(this.palette.id);
    this.rules.reset();
    this.navigator.reset();
    this.animator.reset();
    this.lastMove = null;
    this.isFinished = false;
    this.callbacks.onSyncUi();
    this.startLoop(playerColor);
    if (playerColor === 'b') {
      this.callbacks.onStatus('Ход бота...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.callbacks.onStatus('Ваш ход (Белые)');
    }
  }

  public toggleAnalysis(playerColor: PieceColor, selectedLevel: number): void {
    this.clearTransient();
    const res = this.navigator.toggleAnalysis(this.rules, this.animator);
    if (!res) {
      return;
    }
    if (res.entered) {
      this.callbacks.onStatus('Обдумывание: ходите за обе стороны');
      this.callbacks.onSyncUi();
      return;
    }
    this.lastMove = res.lastMove;
    this.callbacks.onSyncUi();
    if (this.isFinished) {
      this.callbacks.onStatus('Партия завершена');
    } else if (this.rules.getTurn() !== playerColor) {
      this.callbacks.onStatus('Бот думает...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor));
    }
  }

  public handleBoardClick(clientX: number, clientY: number, playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    if (this.isPaused || this.engine.isThinking() || this.selection.isPromoting()) {
      return;
    }
    if (!this.navigator.canPlayerMove(this.isFinished, this.rules.getTurn(), playerColor)) {
      return;
    }
    const sq = this.renderer.getSquareFromClient(clientX, clientY, playerColor === 'b');
    if (!sq) {
      return;
    }
    const allowedColor = this.navigator.isAnalysisMode() ? this.rules.getTurn() : playerColor;
    const action = this.selection.selectSquare(this.rules, sq, allowedColor);
    if (action.type === 'PROMOTION_REQUIRED') {
      this.callbacks.onShowPromotion(true);
    } else if (action.type === 'MOVE') {
      this.executeMove(action.move, playerColor, selectedLevel, unlockedLevel);
    }
  }

  public completePromotion(promo: PromotionPiece, playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    const move = this.selection.resolvePromotion(promo);
    this.callbacks.onShowPromotion(false);
    if (move) {
      this.executeMove(move, playerColor, selectedLevel, unlockedLevel);
    }
  }

  public async requestHint(selectedLevel: number, prevStatus: string): Promise<void> {
    if (this.engine.isThinking() || this.selection.isPromoting() || this.rules.getOutcome().status !== 'PLAYING') {
      return;
    }
    this.callbacks.onStatus('Анализ позиции...');
    const res = await this.engine.requestMove(Math.max(14, selectedLevel), this.rules.getUciHistory());
    if (res.cancelled) {
      return;
    }
    if (!res.move) {
      this.callbacks.onStatus(prevStatus);
      return;
    }
    const parsed = this.rules.parseUciToSquares(res.move);
    if (parsed) {
      this.hintArrow = { from: parsed.from, to: parsed.to };
    }
    this.callbacks.onStatus(`Подсказка: ${res.move}`);
  }

  public navigate(
    fn: (rules: ChessRules, anim: ChessBoardAnimator, last: ChessMove | null, fin: boolean, col: PieceColor) => { changed: boolean; lastMove: ChessMove | null; statusText: string | null },
    playerColor: PieceColor
  ): void {
    const outcome = fn(this.rules, this.animator, this.lastMove, this.isFinished, playerColor);
    if (!outcome.changed) {
      return;
    }
    this.selection.clear();
    this.hintArrow = null;
    this.callbacks.onShowPromotion(false);
    this.lastMove = outcome.lastMove;
    this.callbacks.onSyncUi();
    if (outcome.statusText !== null) {
      this.callbacks.onStatus(outcome.statusText);
    }
  }

  public loadReplay(item: SavedChessGame): void {
    this.clearTransient();
    this.isFinished = true;
    this.lastMove = this.navigator.loadReplay(item, this.rules, this.animator);
    this.callbacks.onSyncUi();
    this.startLoop(item.player_color === 'b' ? 'b' : 'w');
    this.callbacks.onStatus(`Просмотр партии (Ур. ${item.level}): используйте < >`);
  }

  private executeMove(move: ChessMove, playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
    if (!movingPiece || !this.rules.makeMove(move)) {
      return;
    }
    this.navigator.recordLatestMove(this.rules);
    this.selection.clear();
    this.hintArrow = null;
    this.lastMove = move;
    this.animator.animateMove(movingPiece, move, 170);
    this.callbacks.onSyncUi();
    const outcome = this.rules.getOutcome();
    if (this.navigator.isAnalysisMode()) {
      this.callbacks.onStatus(this.statusFormatter.formatAnalysisOutcome(this.rules, outcome));
      return;
    }
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
      return;
    }
    this.callbacks.onStatus('Бот думает...');
    void this.triggerBotMove(playerColor, selectedLevel, unlockedLevel);
  }

  private async triggerBotMove(playerColor: PieceColor, selectedLevel: number, unlockedLevel: number = selectedLevel): Promise<void> {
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
    this.hintArrow = null;
    this.lastMove = applied;
    if (botPiece) {
      this.animator.animateMove(botPiece, applied, 190);
    }
    this.callbacks.onSyncUi();
    const outcome = this.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
      return;
    }
    this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor));
  }

  private finishMatch(outcome: Exclude<GameOutcome, { status: 'PLAYING' }>, playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    this.isFinished = true;
    this.callbacks.onSyncUi();
    const uciMoves = this.rules.getUciHistory();
    const evaluated = this.evaluator.evaluate(outcome, playerColor, selectedLevel, unlockedLevel, uciMoves.length);
    if (evaluated.nextUnlockedLevel > unlockedLevel) {
      this.callbacks.onLevelUnlocked(evaluated.nextUnlockedLevel);
    }
    this.callbacks.onStatus(evaluated.statusText);
    this.callbacks.onMatchFinished?.(evaluated.score, Math.max(unlockedLevel, evaluated.nextUnlockedLevel), evaluated.movesCount);
    if (uciMoves.length > 0) {
      void this.engineClient.saveGameRecord({
        level: selectedLevel,
        player_color: playerColor,
        result: evaluated.resultCode,
        score: evaluated.score,
        moves_count: evaluated.movesCount,
        uci_moves: uciMoves.join(' '),
        san_moves: this.rules.getSanHistory().join(' ')
      });
    }
  }

  private startLoop(playerColor: PieceColor): void {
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
        playerColor === 'b',
        this.palette,
        this.hintArrow,
        this.navigator.isAnalysisOrReplay(),
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
