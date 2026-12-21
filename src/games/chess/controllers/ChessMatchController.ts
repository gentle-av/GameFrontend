import { ChessEngineApiClient } from '../api/ChessEngineApiClient.js';
import { ChessSessionApiClient } from '../api/ChessSessionApiClient.js';
import { MAX_CHESS_LEVEL, PVP_ONLINE_LEVEL, TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessPalette, pickRandomChessPalette } from '../core/ChessTheme.js';
import {
  ActiveChessSession,
  ChessMove,
  EngineAnalysisLine,
  GameOutcome,
  MoveEvalEntry,
  PieceColor,
  PromotionPiece,
  PvpMatch,
  SavedChessGame
} from '../core/Types.js';
import { ChessPvpService } from '../pvp/ChessPvpService.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from '../renderers/ChessBoardRenderer.js';
import { ChessCapturedView } from '../ui/ChessCapturedView.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { ChessMatchEvaluator } from '../core/ChessMatchEvaluator.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';

export interface MatchCallbacks {
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onScoreChanged: (score: number, delta: number | null) => void;
  onLevelUnlocked: (unlockedLevel: number) => void;
  onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
  onShowPromotion: (show: boolean) => void;
  onAnalysisLoading: (
    historySan: string | null,
    playedSan: string | null,
    playedEval?: MoveEvalEntry
  ) => void;
  onAnalysisResult: (
    lines: EngineAnalysisLine[],
    historySan: string | null,
    bestSan: string | null,
    playedSan: string | null,
    playedEval?: MoveEvalEntry,
    error?: string
  ) => void;
  onAnalysisClear: () => void;
}

export class ChessMatchController {
  public readonly rules: ChessRules = new ChessRules();
  public readonly navigator: ChessSessionNavigator = new ChessSessionNavigator();
  public readonly selection: ChessBoardSelection = new ChessBoardSelection();
  public readonly scorer: ChessMoveScorer;
  private orientation: ChessBoardOrientation;
  private tracker: ChessSessionTracker;
  private animator: ChessBoardAnimator;
  private renderer: ChessBoardRenderer;
  private engine: ChessEngineCoordinator;
  private analysis: ChessAnalysisController;
  private pvpRunner: ChessPvpMatchRunner = new ChessPvpMatchRunner();
  private evaluator: ChessMatchEvaluator = new ChessMatchEvaluator();
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
  private callbacks: MatchCallbacks;
  private palette: ChessPalette = pickRandomChessPalette();
  private lastMove: ChessMove | null = null;
  private currentLevel: number = 1;
  private finished: boolean = false;
  private isPaused: boolean = false;
  private rafId: number | null = null;
  private capturedView: ChessCapturedView;

  constructor(
    renderer: ChessBoardRenderer,
    animator: ChessBoardAnimator,
    orientation: ChessBoardOrientation,
    engine: ChessEngineCoordinator,
    engineApi: ChessEngineApiClient,
    sessionApi: ChessSessionApiClient,
    capturedView: ChessCapturedView,
    callbacks: MatchCallbacks
  ) {
    this.renderer = renderer;
    this.animator = animator;
    this.orientation = orientation;
    this.engine = engine;
    this.capturedView = capturedView;
    this.tracker = new ChessSessionTracker(sessionApi);
    this.callbacks = callbacks;
    this.analysis = new ChessAnalysisController(engineApi, {
      onSyncUi: () => this.callbacks.onSyncUi(),
      onAnalysisLoading: (h, p, e) => this.callbacks.onAnalysisLoading(h, p, e),
      onAnalysisResult: (l, h, b, p, e, err) =>
        this.callbacks.onAnalysisResult(l, h, b, p, e, err),
      onAnalysisClear: () => this.callbacks.onAnalysisClear()
    });
    this.scorer = new ChessMoveScorer(engineApi, () => {
      this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
      this.callbacks.onSyncUi();
    });
  }

  public setPvpService(service: ChessPvpService | null): void {
    this.pvpRunner.setService(service);
  }

  public isPvpMode(): boolean {
    return this.pvpRunner.isActive();
  }

  public getActivePvpMatchId(): number | null {
    return this.pvpRunner.getMatchId();
  }

  public isTwoPlayers(): boolean {
    return this.currentLevel === TWO_PLAYERS_LEVEL;
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public hasMoves(): boolean {
    return this.rules.getUciHistory().length > 0;
  }

  public renderCaptured(): void {
    this.capturedView.render(this.rules, this.orientation.isFlipped(), this.palette);
  }

  public isEngineAnalysisEnabled(): boolean {
    return this.analysis.isEnabled();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public stop(): void {
    this.orientation.cancelScheduledFlip();
    this.engine.cancelPending();
    this.analysis.cancel();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public clearTransient(keepEngineAnalysis: boolean = false): void {
    this.orientation.cancelScheduledFlip();
    this.engine.cancelPending();
    this.selection.clear();
    this.callbacks.onShowPromotion(false);
    if (keepEngineAnalysis) {
      this.analysis.cancel();
      this.analysis.clearArrows();
    } else {
      this.analysis.reset();
    }
  }

  public startPvpMatch(match: PvpMatch, myUserId: number): void {
    this.clearTransient(false);
    this.tracker.detach();
    const attached = this.pvpRunner.attach(match, myUserId);
    this.currentLevel = PVP_ONLINE_LEVEL;
    this.palette = pickRandomChessPalette(this.palette.id);
    this.rules.reset();
    this.navigator.reset();
    this.animator.reset();
    this.scorer.reset();
    this.finished = attached.isFinished;
    this.orientation.setOrientation(attached.playerColor);
    const uciTokens = match.uci_moves.trim().split(/\s+/).filter(Boolean);
    this.lastMove = this.rules.loadFromUciList(uciTokens);
    this.navigator.buildLinearFromRules(this.rules);
    this.callbacks.onScoreChanged(0, null);
    this.callbacks.onSyncUi();
    this.renderCaptured();
    this.startLoop();
    this.callbacks.onStatus(this.pvpRunner.formatStatus(this.rules, this.finished));
  }

  public syncPvpMatch(match: PvpMatch): void {
    const syncRes = this.pvpRunner.sync(match, this.rules, this.navigator, this.animator);
    if (!syncRes.isCurrentMatch) {
      return;
    }
    if (syncRes.boardUpdated) {
      if (syncRes.lastMove) {
        this.lastMove = syncRes.lastMove;
      }
      this.renderCaptured();
      this.callbacks.onSyncUi();
    }
    if (syncRes.becameFinished && !this.finished) {
      this.finished = true;
      this.callbacks.onSyncUi();
    }
    this.callbacks.onStatus(this.pvpRunner.formatStatus(this.rules, this.finished));
  }

  public startNew(playerColor: PieceColor, selectedLevel: number, abandonCurrent: boolean = true): void {
    this.pvpRunner.clear();
    this.clearTransient(false);
    this.currentLevel = selectedLevel;
    this.palette = pickRandomChessPalette(this.palette.id);
    this.rules.reset();
    this.navigator.reset();
    this.animator.reset();
    this.scorer.reset();
    this.lastMove = null;
    this.finished = false;
    this.orientation.setOrientation(this.isTwoPlayers() ? 'w' : playerColor);
    void this.tracker.beginNewSession(
      selectedLevel,
      playerColor,
      abandonCurrent && !this.navigator.isReplayMode()
    );
    this.callbacks.onScoreChanged(0, null);
    this.callbacks.onSyncUi();
    this.renderCaptured();
    this.startLoop();
    if (this.isTwoPlayers()) {
      this.tracker.markTurnStart();
      this.callbacks.onStatus('Вдвоём • Ход Белых');
      return;
    }
    if (playerColor === 'b') {
      this.callbacks.onStatus('Ход бота...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.tracker.markTurnStart();
      this.callbacks.onStatus('Ваш ход (Белые)');
    }
  }

  public resumeSession(session: ActiveChessSession, unlockedLevel: number): void {
    this.pvpRunner.clear();
    this.clearTransient(false);
    this.palette = pickRandomChessPalette(this.palette.id);
    this.animator.reset();
    const playerColor: PieceColor = session.player_color === 'b' ? 'b' : 'w';
    const level =
      session.level === TWO_PLAYERS_LEVEL
        ? TWO_PLAYERS_LEVEL
        : Math.min(MAX_CHESS_LEVEL, Math.max(1, session.level));
    this.currentLevel = level;
    this.lastMove = this.navigator.restoreActiveSession(session, this.rules, this.animator);
    this.tracker.attachExistingSession(session.id, level, playerColor);
    this.scorer.restore(session.move_score ?? 0, session.move_evals ?? []);
    this.finished = false;
    this.orientation.setOrientation(this.isTwoPlayers() ? this.rules.getTurn() : playerColor);
    this.callbacks.onScoreChanged(this.scorer.getScore(), this.scorer.getLastDelta());
    this.callbacks.onSyncUi();
    this.renderCaptured();
    this.startLoop();
    const outcome = this.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, level, unlockedLevel);
      return;
    }
    if (this.isTwoPlayers()) {
      this.tracker.markTurnStart();
      this.callbacks.onStatus(
        `Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true)}`
      );
      return;
    }
    if (this.rules.getTurn() !== playerColor) {
      this.callbacks.onStatus('Продолжение партии • Ход бота...');
      void this.triggerBotMove(playerColor, level, unlockedLevel);
    } else {
      this.tracker.markTurnStart();
      this.callbacks.onStatus(
        `Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false)}`
      );
    }
  }

  public resign(playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    if (this.finished || this.navigator.isAnalysisOrReplay() || !this.hasMoves()) {
      return;
    }
    if (this.pvpRunner.isActive()) {
      this.clearTransient(false);
      this.finished = true;
      this.callbacks.onStatus('Вы сдались в PvP-партии');
      this.callbacks.onSyncUi();
      this.pvpRunner.resign();
      return;
    }
    this.clearTransient(false);
    this.finished = true;
    const uciMoves = this.rules.getUciHistory();
    const movesCount = Math.ceil(uciMoves.length / 2);
    if (this.isTwoPlayers()) {
      const loserSide = this.rules.getTurn();
      const winnerLabel = loserSide === 'w' ? 'Чёрные' : 'Белые';
      const resultCode = loserSide === playerColor ? 'LOSS' : 'WIN';
      const score = Math.max(0, this.scorer.getScore());
      this.callbacks.onScoreChanged(score, null);
      this.callbacks.onStatus(`Сдача! Победили ${winnerLabel}`);
      this.callbacks.onSyncUi();
      void this.tracker.completeSession(
        resultCode,
        score,
        movesCount,
        uciMoves.join(' '),
        this.rules.getSanHistory().join(' ')
      );
      return;
    }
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

  public toggleEngineAnalysis(): void {
    if (this.engine.isThinking()) {
      return;
    }
    this.analysis.toggle(this.rules, this.navigator, this.scorer, this.currentLevel);
  }

  public toggleAnalysis(playerColor: PieceColor, selectedLevel: number): void {
    this.clearTransient(false);
    const res = this.navigator.toggleAnalysis(this.rules, this.animator);
    if (!res) {
      return;
    }
    this.tracker.markTurnStart();
    if (res.entered) {
      this.callbacks.onStatus('Обдумывание: ходите за обе стороны');
      this.analysis.enableAndStart(this.rules, this.navigator, this.scorer, this.currentLevel);
      return;
    }
    this.lastMove = res.lastMove;
    if (this.isTwoPlayers() && !this.navigator.isReplayMode()) {
      this.orientation.setOrientation(this.rules.getTurn());
    }
    this.callbacks.onSyncUi();
    this.renderCaptured();
    if (this.navigator.isReplayMode()) {
      this.callbacks.onStatus('Повтор партии (выберите ход)');
    } else if (this.finished) {
      this.callbacks.onStatus('Партия завершена');
    } else if (this.isTwoPlayers()) {
      this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true));
    } else if (this.rules.getTurn() !== playerColor) {
      this.callbacks.onStatus('Бот думает...');
      void this.triggerBotMove(playerColor, selectedLevel);
    } else {
      this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false));
    }
  }

  public playAnalysisUciMove(
    uciMove: string,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    if (this.selection.isPromoting()) {
      return;
    }
    if (!this.navigator.isAnalysisMode()) {
      const entered = this.navigator.toggleAnalysis(this.rules, this.animator);
      if (!entered || !entered.entered) {
        return;
      }
      this.analysis.enableAndStart(this.rules, this.navigator, this.scorer, this.currentLevel);
    }
    const parsed = this.rules.parseUciToSquares(uciMove);
    if (!parsed) {
      return;
    }
    const promo = uciMove.length >= 5 ? (uciMove[4].toLowerCase() as PromotionPiece) : undefined;
    this.executeMove(
      { from: parsed.from, to: parsed.to, promotion: promo },
      playerColor,
      selectedLevel,
      unlockedLevel
    );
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
    const effectiveColor = this.pvpRunner.isActive() ? this.pvpRunner.getPlayerColor() : playerColor;
    const twoPlayers = this.isTwoPlayers();
    if (!this.navigator.canPlayerMove(this.finished, this.rules.getTurn(), effectiveColor, twoPlayers)) {
      return;
    }
    const sq = this.renderer.getSquareFromClient(clientX, clientY, this.orientation.isFlipped());
    if (!sq) {
      return;
    }
    const allowedColor =
      this.navigator.isAnalysisMode() || twoPlayers ? this.rules.getTurn() : effectiveColor;
    const action = this.selection.selectSquare(this.rules, sq, allowedColor);
    if (action.type === 'PROMOTION_REQUIRED') {
      this.callbacks.onShowPromotion(true);
    } else if (action.type === 'MOVE') {
      this.executeMove(action.move, effectiveColor, selectedLevel, unlockedLevel);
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
      const effectiveColor = this.pvpRunner.isActive() ? this.pvpRunner.getPlayerColor() : playerColor;
      this.executeMove(move, effectiveColor, selectedLevel, unlockedLevel);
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
      this.analysis.setSingleHint({ from: parsed.from, to: parsed.to, kind: 'BEST' });
    }
    this.callbacks.onStatus(`Подсказка: ${res.move}`);
  }

  public navigate(
    fn: (
      rules: ChessRules,
      anim: ChessBoardAnimator,
      last: ChessMove | null,
      fin: boolean,
      col: PieceColor,
      twoPlayers: boolean
    ) => { changed: boolean; lastMove: ChessMove | null; statusText: string | null },
    playerColor: PieceColor
  ): void {
    const effectiveColor = this.pvpRunner.isActive() ? this.pvpRunner.getPlayerColor() : playerColor;
    const outcome = fn(
      this.rules,
      this.animator,
      this.lastMove,
      this.finished,
      effectiveColor,
      this.isTwoPlayers()
    );
    if (!outcome.changed) {
      return;
    }
    this.orientation.cancelScheduledFlip();
    this.selection.clear();
    this.analysis.clearArrows();
    this.callbacks.onShowPromotion(false);
    this.lastMove = outcome.lastMove;
    if (this.isTwoPlayers() && !this.navigator.isAnalysisOrReplay() && !this.finished) {
      this.orientation.setOrientation(this.rules.getTurn());
    }
    this.callbacks.onSyncUi();
    this.renderCaptured();
    if (this.pvpRunner.isActive()) {
      this.callbacks.onStatus(this.pvpRunner.formatStatus(this.rules, this.finished));
      return;
    }
    if (outcome.statusText !== null) {
      this.callbacks.onStatus(outcome.statusText);
    }
    if (this.analysis.isEnabled()) {
      void this.analysis.refresh(this.rules, this.navigator, this.scorer);
    }
  }

  public loadReplay(item: SavedChessGame): void {
    this.pvpRunner.clear();
    this.clearTransient(false);
    this.tracker.detach();
    this.scorer.reset();
    this.currentLevel =
      item.level === TWO_PLAYERS_LEVEL
        ? TWO_PLAYERS_LEVEL
        : Math.min(MAX_CHESS_LEVEL, Math.max(1, item.level));
    this.orientation.setOrientation(item.player_color === 'b' ? 'b' : 'w');
    this.finished = true;
    this.lastMove = this.navigator.loadReplay(item, this.rules, this.animator);
    this.callbacks.onScoreChanged(item.score, null);
    this.callbacks.onSyncUi();
    this.renderCaptured();
    this.startLoop();
    const label = this.isTwoPlayers() ? 'Вдвоём' : `Ур. ${item.level}`;
    this.callbacks.onStatus(`Повтор партии (${label})`);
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
    const twoPlayers = this.isTwoPlayers();
    const uciAfter = this.rules.getUciHistory();
    const ply = uciAfter.length;
    const playerMoveUci = uciAfter[ply - 1];
    this.navigator.recordLatestMove(this.rules);
    const outcome = this.rules.getOutcome();
    if (this.pvpRunner.isActive()) {
      this.selection.clear();
      this.analysis.clearArrows();
      this.lastMove = move;
      this.animator.animateMove(movingPiece, move, 170);
      this.callbacks.onSyncUi();
      this.renderCaptured();
      const pvpOutcome = this.pvpRunner.submitMove(this.rules, outcome);
      if (pvpOutcome.isFinished) {
        this.finished = true;
      }
      this.callbacks.onStatus(this.pvpRunner.formatStatus(this.rules, this.finished));
      return;
    }
    if (!this.navigator.isReplayMode()) {
      const savePromise = this.tracker.recordMove(this.rules, inAnalysis);
      if (!inAnalysis && !twoPlayers) {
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
    }
    this.selection.clear();
    this.analysis.clearArrows();
    this.lastMove = move;
    this.animator.animateMove(movingPiece, move, 170);
    this.callbacks.onSyncUi();
    this.renderCaptured();
    if (inAnalysis) {
      this.callbacks.onStatus(this.statusFormatter.formatAnalysisOutcome(this.rules, outcome));
      if (this.analysis.isEnabled()) {
        void this.analysis.refresh(this.rules, this.navigator, this.scorer);
      }
      return;
    }
    if (this.analysis.isEnabled()) {
      void this.analysis.refresh(this.rules, this.navigator, this.scorer);
    }
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
      return;
    }
    if (twoPlayers) {
      this.tracker.markTurnStart();
      this.orientation.scheduleFlipTo(this.rules.getTurn(), 220);
      this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, true));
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
    this.analysis.clearArrows();
    this.lastMove = applied;
    if (botPiece) {
      this.animator.animateMove(botPiece, applied, 190);
    }
    this.callbacks.onSyncUi();
    this.renderCaptured();
    if (this.analysis.isEnabled()) {
      void this.analysis.refresh(this.rules, this.navigator, this.scorer);
    }
    const outcome = this.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.finishMatch(outcome, playerColor, selectedLevel, unlockedLevel);
      return;
    }
    this.tracker.markTurnStart();
    this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(this.rules, playerColor, false));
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
    if (!this.isTwoPlayers()) {
      this.callbacks.onMatchFinished?.(
        evaluated.score,
        Math.max(unlockedLevel, evaluated.nextUnlockedLevel),
        evaluated.movesCount
      );
    }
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
        this.analysis.getCurrentHighlightedQuality(this.navigator, this.scorer),
        this.animator.getAnimation(),
        this.animator.getJumpFlashStart(),
        this.orientation.isFlipped(),
        this.palette,
        this.analysis.getHintArrows(),
        this.navigator.isAnalysisOrReplay(),
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
