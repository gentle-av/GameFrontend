import { ChessEngineApiClient } from '../api/ChessEngineApiClient.js';
import { ChessPuzzleApiClient } from '../api/ChessPuzzleApiClient.js';
import { ChessSessionApiClient } from '../api/ChessSessionApiClient.js';
import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessPalette, pickRandomChessPalette } from '../core/ChessTheme.js';
import {
  ActiveChessSession,
  ChessMove,
  EngineAnalysisLine,
  MoveEvalEntry,
  PieceColor,
  PromotionPiece,
  PuzzlePhase,
  PvpMatch,
  SavedChessGame,
  UserChessRatings
} from '../core/Types.js';
import { ChessPvpService } from '../pvp/ChessPvpService.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from '../renderers/ChessBoardRenderer.js';
import { ChessBannerState } from '../renderers/ChessGameOverOverlay.js';
import { ChessRenderLoop } from '../renderers/ChessRenderLoop.js';
import { ChessCapturedView } from '../ui/ChessCapturedView.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBoardNavigationHandler, NavigationFn } from './ChessBoardNavigationHandler.js';
import { ChessBotMatchRunner } from './ChessBotMatchRunner.js';
import { ChessClockController } from './ChessClockController.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { ChessMatchLifecycle } from './ChessMatchLifecycle.js';
import { ChessMoveExecutor } from './ChessMoveExecutor.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPuzzleRunner } from './ChessPuzzleRunner.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';

export interface MatchCallbacks {
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onScoreChanged: (score: number, delta: number | null) => void;
  onLevelUnlocked: (unlockedLevel: number) => void;
  onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
  onShowPromotion: (show: boolean) => void;
  onShowHint: (advice: string) => void;
  onHideHint: () => void;
  onPuzzleSolvedCountUpdated: (solvedCount: number) => void;
  onRatingsUpdated: (ratings: UserChessRatings, delta?: number) => void;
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
  onClockUpdated?: (
    enabled: boolean,
    whiteMs: number,
    blackMs: number,
    activeSide: PieceColor | null,
    flipped: boolean,
    isDaily: boolean
  ) => void;
}

export class ChessMatchController {
  public readonly rules: ChessRules = new ChessRules();
  public readonly navigator: ChessSessionNavigator = new ChessSessionNavigator();
  public readonly selection: ChessBoardSelection = new ChessBoardSelection();
  public readonly scorer: ChessMoveScorer;
  public readonly clock: ChessClockController = new ChessClockController();
  private orientation: ChessBoardOrientation;
  private tracker: ChessSessionTracker;
  private animator: ChessBoardAnimator;
  private renderLoop: ChessRenderLoop;
  private engine: ChessEngineCoordinator;
  private analysis: ChessAnalysisController;
  private pvpRunner: ChessPvpMatchRunner = new ChessPvpMatchRunner();
  private puzzleRunner: ChessPuzzleRunner;
  private lifecycle: ChessMatchLifecycle;
  private moveExecutor: ChessMoveExecutor;
  private navHandler: ChessBoardNavigationHandler;
  private callbacks: MatchCallbacks;
  private palette: ChessPalette = pickRandomChessPalette();
  private lastMove: ChessMove | null = null;
  private currentLevel: number = 1;
  private finished: boolean = false;
  private isPaused: boolean = false;
  private capturedView: ChessCapturedView;
  private gameOverBanner: ChessBannerState | null = null;
  private engineApi: ChessEngineApiClient;
  private botRunner: ChessBotMatchRunner;
  private isDrawNegotiating: boolean = false;
  private drawCooldownPly: number = 0;

  constructor(
    renderer: ChessBoardRenderer,
    animator: ChessBoardAnimator,
    orientation: ChessBoardOrientation,
    engine: ChessEngineCoordinator,
    engineApi: ChessEngineApiClient,
    sessionApi: ChessSessionApiClient,
    puzzleApi: ChessPuzzleApiClient,
    capturedView: ChessCapturedView,
    callbacks: MatchCallbacks
  ) {
    this.renderLoop = new ChessRenderLoop(renderer);
    this.animator = animator;
    this.orientation = orientation;
    this.engine = engine;
    this.engineApi = engineApi;
    this.capturedView = capturedView;
    this.callbacks = callbacks;
    this.tracker = new ChessSessionTracker(sessionApi, (ratings, delta) =>
      this.callbacks.onRatingsUpdated(ratings, delta)
    );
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
    this.puzzleRunner = new ChessPuzzleRunner(puzzleApi, {
      onStatus: text => this.callbacks.onStatus(text),
      onSyncUi: () => this.callbacks.onSyncUi(),
      onRenderCaptured: () => this.renderCaptured(),
      onLastMove: move => {
        this.lastMove = move;
      },
      onOrientation: color => this.orientation.setOrientation(color),
      onShowHint: advice => this.callbacks.onShowHint(advice),
      onHideHint: () => this.callbacks.onHideHint(),
      onSolvedCountUpdated: count => this.callbacks.onPuzzleSolvedCountUpdated(count),
      onRatingsUpdated: (ratings, delta) => this.callbacks.onRatingsUpdated(ratings, delta)
    });
    const botRunner = new ChessBotMatchRunner(this.engine, this.tracker, this.scorer, {
      onStatus: text => this.callbacks.onStatus(text),
      onSyncUi: () => this.callbacks.onSyncUi(),
      onRenderCaptured: () => this.renderCaptured(),
      onLastMove: move => {
        this.lastMove = move;
      },
      onScoreChanged: (score, delta) => this.callbacks.onScoreChanged(score, delta),
      onLevelUnlocked: level => this.callbacks.onLevelUnlocked(level),
      onMatchFinished: callbacks.onMatchFinished,
      onFinishedState: () => {
        this.finished = true;
      },
      onGameOverBanner: banner => {
        this.gameOverBanner = banner;
      },
      onBotMoveCommitted: (movedSide, nextSide) => {
        this.clock.onMoveCommitted(movedSide, nextSide);
        this.syncClockDisplay();
      }
    });
    this.botRunner = botRunner;
    this.lifecycle = new ChessMatchLifecycle({
      rules: this.rules,
      navigator: this.navigator,
      animator: this.animator,
      orientation: this.orientation,
      tracker: this.tracker,
      scorer: this.scorer,
      analysis: this.analysis,
      botRunner,
      pvpRunner: this.pvpRunner,
      puzzleRunner: this.puzzleRunner,
      clock: this.clock,
      syncClockDisplay: () => this.syncClockDisplay(),
      getPalette: () => this.palette,
      setPalette: p => {
        this.palette = p;
      },
      getCurrentLevel: () => this.currentLevel,
      setCurrentLevel: lvl => {
        this.currentLevel = lvl;
      },
      setLastMove: m => {
        this.lastMove = m;
      },
      setGameOverBanner: banner => {
        this.gameOverBanner = banner;
      },
      isFinished: () => this.finished,
      setFinished: f => {
        this.finished = f;
      },
      hasMoves: () => this.hasMoves(),
      isTwoPlayers: () => this.isTwoPlayers(),
      clearTransient: keep => this.clearTransient(keep),
      renderCaptured: () => this.renderCaptured(),
      startRenderLoop: () => this.startRenderLoop(),
      onStatus: text => this.callbacks.onStatus(text),
      onSyncUi: () => this.callbacks.onSyncUi(),
      onScoreChanged: (s, d) => this.callbacks.onScoreChanged(s, d),
      onMatchFinished: callbacks.onMatchFinished
    });
    this.moveExecutor = new ChessMoveExecutor({
      rules: this.rules,
      navigator: this.navigator,
      selection: this.selection,
      renderer,
      animator: this.animator,
      orientation: this.orientation,
      engine: this.engine,
      tracker: this.tracker,
      scorer: this.scorer,
      analysis: this.analysis,
      botRunner,
      pvpRunner: this.pvpRunner,
      puzzleRunner: this.puzzleRunner,
      clock: this.clock,
      syncClockDisplay: () => this.syncClockDisplay(),
      getCurrentLevel: () => this.currentLevel,
      isPaused: () => this.isPaused,
      isFinished: () => this.finished,
      setFinished: f => {
        this.finished = f;
      },
      isTwoPlayers: () => this.isTwoPlayers(),
      setLastMove: m => {
        this.lastMove = m;
      },
      renderCaptured: () => this.renderCaptured(),
      onShowPromotion: show => this.callbacks.onShowPromotion(show),
      onShowHint: advice => this.callbacks.onShowHint(advice),
      onHideHint: () => this.callbacks.onHideHint(),
      onStatus: text => this.callbacks.onStatus(text),
      onSyncUi: () => this.callbacks.onSyncUi()
    });
    this.navHandler = new ChessBoardNavigationHandler({
      rules: this.rules,
      navigator: this.navigator,
      selection: this.selection,
      animator: this.animator,
      orientation: this.orientation,
      engine: this.engine,
      tracker: this.tracker,
      scorer: this.scorer,
      analysis: this.analysis,
      botRunner,
      pvpRunner: this.pvpRunner,
      puzzleRunner: this.puzzleRunner,
      getLastMove: () => this.lastMove,
      setLastMove: m => {
        this.lastMove = m;
      },
      getCurrentLevel: () => this.currentLevel,
      isFinished: () => this.finished,
      isTwoPlayers: () => this.isTwoPlayers(),
      clearTransient: keep => this.clearTransient(keep),
      renderCaptured: () => this.renderCaptured(),
      onShowPromotion: show => this.callbacks.onShowPromotion(show),
      onStatus: text => this.callbacks.onStatus(text),
      onSyncUi: () => this.callbacks.onSyncUi()
    });
  }

  public setTimeControl(presetId: string): void {
    this.clock.configure(presetId);
    this.syncClockDisplay();
  }

  public syncClockDisplay(): void {
    const state = this.clock.getState();
    this.callbacks.onClockUpdated?.(
      state.enabled,
      state.whiteMs,
      state.blackMs,
      state.activeSide,
      this.orientation.isFlipped(),
      state.isDaily
    );
  }

  public canOfferDraw(playerColor: PieceColor): boolean {
    if (
      this.puzzleRunner.isActive() ||
      this.pvpRunner.isActive() ||
      this.finished ||
      this.navigator.isAnalysisOrReplay() ||
      this.engine.isThinking() ||
      this.isDrawNegotiating ||
      this.selection.isPromoting()
    ) {
      return false;
    }
    const ply = this.rules.getUciHistory().length;
    if (ply < 4 || ply < this.drawCooldownPly) {
      return false;
    }
    return this.isTwoPlayers() || this.rules.getTurn() === playerColor;
  }

  public async offerDraw(
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): Promise<void> {
    if (!this.canOfferDraw(playerColor)) {
      return;
    }
    if (this.isTwoPlayers()) {
      this.clearTransient(false);
      this.clock.stop();
      this.syncClockDisplay();
      this.botRunner.finishMatch(
        this.rules,
        { status: 'DRAW_INSUFFICIENT' },
        playerColor,
        selectedLevel,
        unlockedLevel
      );
      return;
    }
    const prevStatus =
      this.rules.getTurn() === playerColor ? 'Ваш ход' : 'Ход соперника';
    this.isDrawNegotiating = true;
    this.callbacks.onSyncUi();
    this.callbacks.onStatus('Предложение ничьей • Оценка позиции...');
    const uciHistory = this.rules.getUciHistory();
    const res = await this.engineApi.analyzePosition(uciHistory, 1);
    this.isDrawNegotiating = false;
    if (this.finished || this.navigator.isAnalysisOrReplay()) {
      this.callbacks.onSyncUi();
      return;
    }
    if (!res.ok || res.lines.length === 0) {
      this.callbacks.onSyncUi();
      this.callbacks.onStatus(prevStatus);
      return;
    }
    const top = res.lines[0];
    const turnSign = this.rules.getTurn() === 'w' ? 1 : -1;
    const whiteCp = top.scoreCp * turnSign;
    const whiteMate = top.mateIn * turnSign;
    const botSign = playerColor === 'w' ? -1 : 1;
    const botAdvantageCp = whiteCp * botSign;
    const botMate = whiteMate * botSign;
    if (botMate <= 0 && botAdvantageCp <= 40) {
      this.clearTransient(false);
      this.clock.stop();
      this.syncClockDisplay();
      this.botRunner.finishMatch(
        this.rules,
        { status: 'DRAW_INSUFFICIENT' },
        playerColor,
        selectedLevel,
        unlockedLevel
      );
      return;
    }
    this.drawCooldownPly = uciHistory.length + 6;
    this.callbacks.onSyncUi();
    this.callbacks.onShowHint(
      'Соперник отклонил предложение ничьей: у него есть преимущество. Повторить предложение можно через 3 хода.'
    );
    this.callbacks.onStatus('Ничья отклонена • Ваш ход');
  }

  public tryPlaySanMove(
    rawSan: string,
    forceCommit: boolean,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): boolean {
    return this.moveExecutor.tryPlaySanMove(
      rawSan,
      forceCommit,
      playerColor,
      selectedLevel,
      unlockedLevel
    );
  }

  public setPvpService(service: ChessPvpService | null): void {
    this.pvpRunner.setService(service);
  }

  public isPvpMode(): boolean {
    return this.pvpRunner.isActive();
  }

  public isPuzzleMode(): boolean {
    return this.puzzleRunner.isActive();
  }

  public isPuzzleLoading(): boolean {
    return this.puzzleRunner.isLoading();
  }

  public isPuzzleCompleted(): boolean {
    return this.puzzleRunner.isCompleted();
  }

  public isPuzzleFailed(): boolean {
    return this.puzzleRunner.isFailed();
  }

  public hasActivePuzzle(): boolean {
    return this.puzzleRunner.getCurrentPuzzle() !== null;
  }

  public getHintsRemaining(): number {
    return this.tracker.getHintsRemaining();
  }

  public canUndo(playerColor: PieceColor): boolean {
    if (
      this.finished ||
      this.pvpRunner.isActive() ||
      this.puzzleRunner.isActive() ||
      this.navigator.isAnalysisOrReplay() ||
      !this.tracker.hasUndosRemaining()
    ) {
      return false;
    }
    const len = this.rules.getUciHistory().length;
    if (len === 0) {
      return false;
    }
    if (!this.isTwoPlayers() && playerColor === 'b' && len <= 1) {
      return false;
    }
    return true;
  }

  public undoMove(playerColor: PieceColor): void {
    this.navHandler.undoMove(playerColor);
  }

  public startPuzzleTraining(phase: PuzzlePhase): void {
    this.lifecycle.startPuzzleTraining(phase);
  }

  public retryCurrentPuzzle(): void {
    this.puzzleRunner.retryCurrent(this.rules, this.navigator, this.animator, this.analysis);
  }

  public loadNextPuzzle(): Promise<void> {
    return this.puzzleRunner.loadNext(this.rules, this.navigator, this.animator, this.analysis);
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
    this.clock.setPaused(paused);
  }

  public stop(): void {
    this.callbacks.onHideHint();
    this.clock.stop();
    this.puzzleRunner.stop();
    this.orientation.cancelScheduledFlip();
    this.engine.cancelPending();
    this.analysis.cancel();
    this.renderLoop.stop();
  }

  public clearTransient(keepEngineAnalysis: boolean = false): void {
    this.orientation.cancelScheduledFlip();
    this.engine.cancelPending();
    this.selection.clear();
    this.callbacks.onShowPromotion(false);
    this.callbacks.onHideHint();
    if (keepEngineAnalysis) {
      this.analysis.cancel();
      this.analysis.clearArrows();
    } else {
      this.analysis.reset();
    }
  }

  public startPvpMatch(match: PvpMatch, myUserId: number): void {
    this.lifecycle.startPvpMatch(match, myUserId);
  }

  public syncPvpMatch(match: PvpMatch): void {
    this.lifecycle.syncPvpMatch(match);
  }

  public startNew(playerColor: PieceColor, selectedLevel: number, abandonCurrent: boolean = true): void {
    this.lifecycle.startNew(playerColor, selectedLevel, abandonCurrent);
  }

  public resumeSession(session: ActiveChessSession, unlockedLevel: number): void {
    this.lifecycle.resumeSession(session, unlockedLevel);
  }

  public resign(playerColor: PieceColor, selectedLevel: number, unlockedLevel: number): void {
    void selectedLevel;
    this.lifecycle.resign(playerColor, unlockedLevel);
  }

  public loadReplay(item: SavedChessGame): void {
    this.lifecycle.loadReplay(item);
  }

  public toggleEngineAnalysis(): void {
    this.navHandler.toggleEngineAnalysis();
  }

  public toggleAnalysis(playerColor: PieceColor, selectedLevel: number): void {
    this.navHandler.toggleAnalysis(playerColor, selectedLevel);
  }

  public navigate(fn: NavigationFn, playerColor: PieceColor): void {
    this.navHandler.navigate(fn, playerColor);
  }

  public playAnalysisUciMove(
    uciMove: string,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    this.moveExecutor.playAnalysisUciMove(uciMove, playerColor, selectedLevel, unlockedLevel);
  }

  public handleBoardClick(
    clientX: number,
    clientY: number,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    this.moveExecutor.handleBoardClick(clientX, clientY, playerColor, selectedLevel, unlockedLevel);
  }

  public completePromotion(
    promo: PromotionPiece,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    this.moveExecutor.completePromotion(promo, playerColor, selectedLevel, unlockedLevel);
  }

  public requestHint(selectedLevel: number, prevStatus: string): Promise<void> {
    return this.moveExecutor.requestHint(selectedLevel, prevStatus);
  }

  private startRenderLoop(): void {
    this.renderLoop.start({
      rules: this.rules,
      selection: this.selection,
      navigator: this.navigator,
      scorer: this.scorer,
      animator: this.animator,
      orientation: this.orientation,
      analysis: this.analysis,
      getLastMove: () => this.lastMove,
      getPalette: () => this.palette,
      getGameOverBanner: () => this.gameOverBanner,
      onTick: now => this.handleClockTick(now)
    });
  }

  private handleClockTick(now: number): void {
    if (
      this.isPaused ||
      this.finished ||
      this.puzzleRunner.isActive() ||
      this.pvpRunner.isActive() ||
      this.navigator.isAnalysisOrReplay()
    ) {
      return;
    }
    const flaggedSide = this.clock.tick(now);
    this.syncClockDisplay();
    if (flaggedSide) {
      this.handleFlagFall(flaggedSide);
    }
  }

  private handleFlagFall(loserColor: PieceColor): void {
    this.clearTransient(false);
    this.finished = true;
    this.clock.stop();
    const winner: PieceColor = loserColor === 'w' ? 'b' : 'w';
    const winnerLabel = winner === 'w' ? 'Белые' : 'Чёрные';
    const isTwo = this.isTwoPlayers();
    const playerColor = this.orientation.getOrientation();
    const isWin = isTwo ? winner === 'w' : winner === playerColor;
    const movesCount = Math.ceil(this.rules.getUciHistory().length / 2);
    const score = isWin ? Math.max(50, this.scorer.getScore()) : Math.round(this.scorer.getScore() * 0.5);
    this.gameOverBanner = {
      title: isTwo ? `ВРЕМЯ! ПОБЕДИЛИ ${winnerLabel.toUpperCase()}` : isWin ? 'ВРЕМЯ СОПЕРНИКА ВЫШЛО' : 'ВАШЕ ВРЕМЯ ВЫШЛО',
      subtitle: `ХОДОВ: ${movesCount}`,
      tone: isTwo ? 'DRAW' : isWin ? 'WIN' : 'LOSS',
      startTime: performance.now()
    };
    this.callbacks.onScoreChanged(score, null);
    this.callbacks.onStatus(`Время вышло • Победили ${winnerLabel}`);
    this.callbacks.onSyncUi();
  }

  public getUndosRemaining(): number {
    return this.tracker.getUndosRemaining();
  }
}
