import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from '../renderers/ChessBoardRenderer.js';
import { ChessBoardSelection } from './ChessBoardSelection.js';
import { ChessEngineClient } from './ChessEngineClient.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { MAX_CHESS_LEVEL } from './ChessLevels.js';
import { ChessMatchEvaluator } from './ChessMatchEvaluator.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessRules } from './ChessRules.js';
import { ChessSessionNavigator } from './ChessSessionNavigator.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';
import { ChessStatusFormatter } from './ChessStatusFormatter.js';
import { ChessPalette, pickRandomChessPalette } from './ChessTheme.js';
import {
  ActiveChessSession,
  ChessMove,
  GameOutcome,
  HintArrow,
  PieceColor,
  PromotionPiece,
  SavedChessGame
} from './Types.js';

export interface MatchCallbacks {
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onScoreChanged: (score: number, delta: number | null) => void;
  onLevelUnlocked: (unlockedLevel: number) => void;
  onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
  onShowPromotion: (show: boolean) => void;
}

export class ChessMatchController {
  public readonly rules: ChessRules = new ChessRules();
  public readonly navigator: ChessSessionNavigator = new ChessSessionNavigator();
  public readonly selection: ChessBoardSelection = new ChessBoardSelection();
  public readonly scorer: ChessMoveScorer;
  private tracker: ChessSessionTracker;
  private animator: ChessBoardAnimator;
  private renderer: ChessBoardRenderer;
  private engine: ChessEngineCoordinator;
  private evaluator: ChessMatchEvaluator = new ChessMatchEvaluator();
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
  private callbacks: MatchCallbacks;
  private palette: ChessPalette = pickRandomChessPalette();
  private lastMove: ChessMove | null = null;
  private hintArrow: HintArrow | null = null;
  private finished: boolean = false;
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
    this.tracker = new ChessSessionTracker(engineClient);
    this.callbacks = callbacks;
    this.scorer = new ChessMoveScorer(engineClient, () => {
      this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
      this.callbacks.onSyncUi();
    });
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public hasMoves(): boolean {
    return this.rules.getUciHistory().length > 0;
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

  public startNew(playerColor: PieceColor, selectedLevel: number, abandonCurrent: boolean = true): void {
    this.clearTransient();
    this.palette = pickRandomChessPalette(this.palette.id);
    this.rules.reset();
    this.navigator.reset();
    this.animator.reset();
    this.scorer.reset();
    this.lastMove = null;
    this.finished = false;
    void this.tracker.beginNewSession(
      selectedLevel,
      playerColor,
      abandonCurrent && !this.navigator.isReplayMode()
    );
    this.callbacks.onScoreChanged(0, null);
    this.callbacks.onSyncUi();
    this.startLoop(playerColor);
    if (playerColor === 'b') {
      this.callbacks.onStatus('Ход бота...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.tracker.markTurnStart();
      this.callbacks.onStatus('Ваш ход (Белые)');
    }
  }

  public resumeSession(session: ActiveChessSession, unlockedLevel: number): void {
    this.clearTransient();
    this.palette = pickRandomChessPalette(this.palette.id);
    this.animator.reset();
    const playerColor: PieceColor = session.player_color === 'b' ? 'b' : 'w';
    const level = Math.min(MAX_CHESS_LEVEL, Math.max(1, session.level));
    this.lastMove = this.navigator.restoreActiveSession(session, this.rules, this.animator);
    this.tracker.attachExistingSession(session.id, level, playerColor);
    this.scorer.restore(session.move_score ?? 0, session.move_evals ?? []);
    this.finished = false;
    this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
    this.callbacks.onSyncUi();
    this.startLoop(playerColor);
    const outcome = this.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, level, unlockedLevel);
      return;
    }
    if (this.rules.getTurn() !== playerColor) {
      this.callbacks.onStatus('Продолжение партии • Ход бота...');
      void this.triggerBotMove(playerColor, level, unlockedLevel);
    } else {
      this.tracker.markTurnStart();
      this.callbacks.onStatus(
        `Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.rules, playerColor)}`
      );
    }
  }

  public resign(playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    if (this.finished || this.navigator.isAnalysisOrReplay() || !this.hasMoves()) {
      return;
    }
    this.clearTransient();
    this.finished = true;
    const uciMoves = this.rules.getUciHistory();
    const movesCount = Math.ceil(uciMoves.length / 2);
    const score = Math.round(Math.max(0, this.scorer.getScore()) * 0.5);
    this.callbacks.onScoreChanged(score, null);
    this.callbacks.onStatus(`Вы сдались (за ходы: ${score})`);
    this.callbacks.onSyncUi();
    this.callbacks.onMatchFinished?.(score, unlockedLevel, movesCount);
    void this.tracker.completeSession(
      'LOSS',
      score,
      movesCount,
      uciMoves.join(' '),
      this.rules.getSanHistory().join(' ')
    );
  }

  public toggleAnalysis(playerColor: PieceColor, selectedLevel: number): void {
    this.clearTransient();
    const res = this.navigator.toggleAnalysis(this.rules, this.animator);
    if (!res) {
      return;
    }
    this.tracker.markTurnStart();
    if (res.entered) {
      this.callbacks.onStatus('Обдумывание: ходите за обе стороны');
      this.callbacks.onSyncUi();
      return;
    }
    this.lastMove = res.lastMove;
    this.callbacks.onSyncUi();
    if (this.finished) {
      this.callbacks.onStatus('Партия завершена');
    } else if (this.rules.getTurn() !== playerColor) {
      this.callbacks.onStatus('Бот думает...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor));
    }
  }

  public handleBoardClick(
    clientX: number,
    clientY: number,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    if (this.isPaused || this.engine.isThinking() || this.selection.isPromoting()) {
      return;
    }
    if (!this.navigator.canPlayerMove(this.finished, this.rules.getTurn(), playerColor)) {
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

  public completePromotion(
    promo: PromotionPiece,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    const move = this.selection.resolvePromotion(promo);
    this.callbacks.onShowPromotion(false);
    if (move) {
      this.executeMove(move, playerColor, selectedLevel, unlockedLevel);
    }
  }

  public async requestHint(selectedLevel: number, prevStatus: string): Promise<void> {
    if (
      this.engine.isThinking() ||
      this.selection.isPromoting() ||
      this.rules.getOutcome().status !== 'PLAYING'
    ) {
      return;
    }
    this.tracker.markHintUsed();
    this.callbacks.onStatus('Анализ позиции...');
    const res = await this.engine.requestMove(
      Math.max(18, selectedLevel),
      this.rules.getUciHistory()
    );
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
    fn: (
      rules: ChessRules,
      anim: ChessBoardAnimator,
      last: ChessMove | null,
      fin: boolean,
      col: PieceColor
    ) => { changed: boolean; lastMove: ChessMove | null; statusText: string | null },
    playerColor: PieceColor
  ): void {
    const outcome = fn(this.rules, this.animator, this.lastMove, this.finished, playerColor);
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
    this.tracker.detach();
    this.scorer.reset();
    this.finished = true;
    this.lastMove = this.navigator.loadReplay(item, this.rules, this.animator);
    this.callbacks.onScoreChanged(item.score, null);
    this.callbacks.onSyncUi();
    this.startLoop(item.player_color === 'b' ? 'b' : 'w');
    this.callbacks.onStatus(`Повтор партии (Ур. ${item.level})`);
  }

  private executeMove(
    move: ChessMove,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
    const uciBefore = this.rules.getUciHistory();
    if (!movingPiece || !this.rules.makeMove(move)) {
      return;
    }
    const inAnalysis = this.navigator.isAnalysisMode();
    const uciAfter = this.rules.getUciHistory();
    const ply = uciAfter.length;
    const playerMoveUci = uciAfter[ply - 1];
    this.navigator.recordLatestMove(this.rules);
    const savePromise = this.tracker.recordMove(this.rules, inAnalysis);
    this.selection.clear();
    this.hintArrow = null;
    this.lastMove = move;
    this.animator.animateMove(movingPiece, move, 170);
    this.callbacks.onSyncUi();
    if (!inAnalysis) {
      void savePromise.then(() =>
        this.scorer.evaluateMoveAsync({
          level: selectedLevel,
          getSessionId: () => this.tracker.getSessionId(),
          ply,
          movesBefore: uciBefore,
          playerMove: playerMoveUci
        })
      );
    }
    const outcome = this.rules.getOutcome();
    if (inAnalysis) {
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

  private async triggerBotMove(
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number = selectedLevel
  ): Promise<void> {
    this.tracker.markTurnStart();
    const res = await this.engine.requestMove(selectedLevel, this.rules.getUciHistory());
    if (res.cancelled) {
      return;
    }
    if (!res.move) {
      this.callbacks.onStatus(`Ошибка: ${res.error ?? 'нет ответа'}`);
      return;
    }
    const botPiece = this.rules.getPiece(
      res.move.charCodeAt(0) - 97,
      res.move.charCodeAt(1) - 49
    );
    const applied = this.rules.makeUciMove(res.move);
    if (!applied) {
      this.callbacks.onStatus(`Некорректный ход движка: ${res.move}`);
      return;
    }
    this.navigator.recordLatestMove(this.rules);
    void this.tracker.recordMove(this.rules, false);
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
    this.tracker.markTurnStart();
    this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor));
  }

  private finishMatch(
    outcome: Exclude<GameOutcome, { status: 'PLAYING' }>,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    this.finished = true;
    this.callbacks.onSyncUi();
    const uciMoves = this.rules.getUciHistory();
    const evaluated = this.evaluator.evaluate(
      outcome,
      playerColor,
      selectedLevel,
      unlockedLevel,
      uciMoves.length,
      this.scorer.getScore()
    );
    if (evaluated.nextUnlockedLevel > unlockedLevel) {
      this.callbacks.onLevelUnlocked(evaluated.nextUnlockedLevel);
    }
    this.callbacks.onScoreChanged(evaluated.score, null);
    this.callbacks.onStatus(evaluated.statusText);
    this.callbacks.onMatchFinished?.(
      evaluated.score,
      Math.max(unlockedLevel, evaluated.nextUnlockedLevel),
      evaluated.movesCount
    );
    if (uciMoves.length > 0) {
      void this.tracker.completeSession(
        evaluated.resultCode,
        evaluated.score,
        evaluated.movesCount,
        uciMoves.join(' '),
        this.rules.getSanHistory().join(' ')
      );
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
