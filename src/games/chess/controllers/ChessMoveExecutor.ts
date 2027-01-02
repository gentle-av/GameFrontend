import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { ChessHintAdvisor } from '../core/ChessHintAdvisor.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';
import { ChessMove, PieceColor, PromotionPiece } from '../core/Types.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBoardRenderer } from '../renderers/ChessBoardRenderer.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBotMatchRunner } from './ChessBotMatchRunner.js';
import { ChessClockController } from './ChessClockController.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPuzzleRunner } from './ChessPuzzleRunner.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';

export interface MoveExecutorContext {
  rules: ChessRules;
  navigator: ChessSessionNavigator;
  selection: ChessBoardSelection;
  renderer: ChessBoardRenderer;
  animator: ChessBoardAnimator;
  orientation: ChessBoardOrientation;
  engine: ChessEngineCoordinator;
  tracker: ChessSessionTracker;
  scorer: ChessMoveScorer;
  analysis: ChessAnalysisController;
  botRunner: ChessBotMatchRunner;
  pvpRunner: ChessPvpMatchRunner;
  puzzleRunner: ChessPuzzleRunner;
  clock: ChessClockController;
  syncClockDisplay: () => void;
  getCurrentLevel: () => number;
  isPaused: () => boolean;
  isFinished: () => boolean;
  setFinished: (finished: boolean) => void;
  isTwoPlayers: () => boolean;
  setLastMove: (move: ChessMove | null) => void;
  renderCaptured: () => void;
  onShowPromotion: (show: boolean) => void;
  onShowHint: (advice: string) => void;
  onHideHint: () => void;
  onStatus: (text: string) => void;
  onSyncUi: () => void;
}

export class ChessMoveExecutor {
  private ctx: MoveExecutorContext;
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
  private hintAdvisor: ChessHintAdvisor = new ChessHintAdvisor();

  constructor(ctx: MoveExecutorContext) {
    this.ctx = ctx;
  }

  public handleBoardClick(
    clientX: number,
    clientY: number,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    const isPuzzle = this.ctx.puzzleRunner.isActive() && !this.ctx.navigator.isAnalysisMode();
    const isPvp = this.ctx.pvpRunner.isActive();
    const effectiveColor = isPuzzle
      ? this.ctx.puzzleRunner.getPlayerColor()
      : isPvp
        ? this.ctx.pvpRunner.getPlayerColor()
        : playerColor;
    const effectiveFinished = isPuzzle
      ? this.ctx.puzzleRunner.isCompleted()
      : this.ctx.isFinished();
    const effectiveTwoPlayers = isPuzzle || isPvp ? false : this.ctx.isTwoPlayers();
    if (
      this.ctx.isPaused() ||
      this.ctx.engine.isThinking() ||
      this.ctx.puzzleRunner.isLoading() ||
      this.ctx.selection.isPromoting()
    ) {
      return;
    }
    if (
      !this.ctx.navigator.canPlayerMove(
        effectiveFinished,
        this.ctx.rules.getTurn(),
        effectiveColor,
        effectiveTwoPlayers
      )
    ) {
      return;
    }
    const sq = this.ctx.renderer.getSquareFromClient(
      clientX,
      clientY,
      this.ctx.orientation.isFlipped()
    );
    if (!sq) {
      return;
    }
    const allowedColor =
      this.ctx.navigator.isAnalysisMode() || effectiveTwoPlayers
        ? this.ctx.rules.getTurn()
        : effectiveColor;
    const result = this.ctx.selection.selectSquare(this.ctx.rules, sq, allowedColor);
    if (result.type === 'PROMOTION_REQUIRED') {
      this.ctx.onShowPromotion(true);
      return;
    }
    if (result.type === 'MOVE') {
      this.executeMove(result.move, effectiveColor, selectedLevel, unlockedLevel);
    }
  }

  public tryPlaySanMove(
    rawSan: string,
    forceCommit: boolean,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): boolean {
    const isPuzzle = this.ctx.puzzleRunner.isActive() && !this.ctx.navigator.isAnalysisMode();
    const isPvp = this.ctx.pvpRunner.isActive();
    const effectiveColor = isPuzzle
      ? this.ctx.puzzleRunner.getPlayerColor()
      : isPvp
        ? this.ctx.pvpRunner.getPlayerColor()
        : playerColor;
    const effectiveFinished = isPuzzle
      ? this.ctx.puzzleRunner.isCompleted()
      : this.ctx.isFinished();
    const effectiveTwoPlayers = isPuzzle || isPvp ? false : this.ctx.isTwoPlayers();
    if (
      this.ctx.isPaused() ||
      this.ctx.engine.isThinking() ||
      this.ctx.puzzleRunner.isLoading() ||
      this.ctx.selection.isPromoting()
    ) {
      return false;
    }
    if (
      !this.ctx.navigator.canPlayerMove(
        effectiveFinished,
        this.ctx.rules.getTurn(),
        effectiveColor,
        effectiveTwoPlayers
      )
    ) {
      return false;
    }
    if (!forceCommit && this.ctx.rules.hasLongerSanExtension(rawSan)) {
      return false;
    }
    const probe = this.ctx.rules.clonePosition();
    const matched = probe.makeSanMove(rawSan);
    if (!matched) {
      return false;
    }
    this.executeMove(matched, effectiveColor, selectedLevel, unlockedLevel);
    return true;
  }

  public completePromotion(
    promo: PromotionPiece,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    const move = this.ctx.selection.resolvePromotion(promo);
    if (!move) {
      return;
    }
    this.ctx.onShowPromotion(false);
    const isPuzzle = this.ctx.puzzleRunner.isActive() && !this.ctx.navigator.isAnalysisMode();
    const effectiveColor = isPuzzle
      ? this.ctx.puzzleRunner.getPlayerColor()
      : this.ctx.pvpRunner.isActive()
        ? this.ctx.pvpRunner.getPlayerColor()
        : playerColor;
    this.executeMove(move, effectiveColor, selectedLevel, unlockedLevel);
  }

  public playAnalysisUciMove(
    uciMove: string,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    if (
      this.ctx.selection.isPromoting() ||
      this.ctx.puzzleRunner.isActive() ||
      !this.ctx.navigator.isReplayMode()
    ) {
      return;
    }
    if (!this.ctx.navigator.isAnalysisMode()) {
      const entered = this.ctx.navigator.toggleAnalysis(this.ctx.rules, this.ctx.animator);
      if (!entered || !entered.entered) {
        return;
      }
      this.ctx.analysis.enableAndStart(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.scorer,
        this.ctx.getCurrentLevel()
      );
    }
    const parsed = this.ctx.rules.parseUciToSquares(uciMove);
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

  public async requestHint(selectedLevel: number, prevStatus: string): Promise<void> {
    if (this.ctx.puzzleRunner.isActive()) {
      this.ctx.puzzleRunner.showSolutionHint(this.ctx.rules, this.ctx.analysis);
      return;
    }
    if (
      this.ctx.engine.isThinking() ||
      this.ctx.selection.isPromoting() ||
      this.ctx.rules.getOutcome().status !== 'PLAYING'
    ) {
      return;
    }
    if (!this.ctx.tracker.hasHintsRemaining()) {
      this.ctx.onShowHint('Лимит подсказок на эту партию исчерпан (0/3).');
      this.ctx.onSyncUi();
      return;
    }
    this.ctx.onStatus('Анализ позиции...');
    const res = await this.ctx.engine.requestMove(
      Math.max(18, selectedLevel),
      this.ctx.rules.getUciHistory()
    );
    if (res.cancelled) {
      return;
    }
    this.ctx.onStatus(prevStatus);
    if (!res.move) {
      return;
    }
    const advice = this.hintAdvisor.buildAdvice(this.ctx.rules, res.move);
    const ply = this.ctx.rules.getUciHistory().length + 1;
    const side = this.ctx.rules.getTurn();
    const allowed = await this.ctx.tracker.logHint(ply, side, advice);
    this.ctx.onSyncUi();
    if (!allowed) {
      this.ctx.onShowHint('Лимит подсказок на эту партию исчерпан (0/3).');
      return;
    }
    const rem = this.ctx.tracker.getHintsRemaining();
    this.ctx.onShowHint(`${advice} (осталось подсказок: ${rem})`);
  }

  private executeMove(
    move: ChessMove,
    playerColor: PieceColor,
    selectedLevel: number,
    unlockedLevel: number
  ): void {
    const movedSide = this.ctx.rules.getTurn();
    const uciBefore = this.ctx.rules.getUciHistory();
    const movingPiece = this.ctx.rules.getPiece(move.from.file, move.from.rank);
    if (!this.ctx.rules.makeMove(move)) {
      return;
    }
    const isPuzzle = this.ctx.puzzleRunner.isActive() && !this.ctx.navigator.isAnalysisMode();
    const isPvp = this.ctx.pvpRunner.isActive();
    const isAnalysis = this.ctx.navigator.isAnalysisMode();
    const twoPlayers = !isPuzzle && !isPvp && this.ctx.isTwoPlayers();
    this.ctx.selection.clear();
    this.ctx.analysis.clearArrows();
    this.ctx.onHideHint();
    this.ctx.navigator.recordLatestMove(this.ctx.rules);
    this.ctx.setLastMove(move);
    if (movingPiece) {
      this.ctx.animator.animateMove(movingPiece, move, 175);
    }
    this.ctx.renderCaptured();
    this.ctx.onSyncUi();
    if (isPuzzle) {
      this.ctx.puzzleRunner.handlePlayerMove(
        move,
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.animator,
        this.ctx.analysis
      );
      return;
    }
    if (isPvp) {
      const outcome = this.ctx.rules.getOutcome();
      const pvpRes = this.ctx.pvpRunner.submitMove(this.ctx.rules, outcome);
      if (pvpRes.isFinished) {
        this.ctx.setFinished(true);
        this.ctx.onSyncUi();
      }
      this.ctx.onStatus(this.ctx.pvpRunner.formatStatus(this.ctx.rules, this.ctx.isFinished()));
      return;
    }
    const uciAfter = this.ctx.rules.getUciHistory();
    const playedUci = uciAfter[uciAfter.length - 1];
    const ply = uciAfter.length;
    const savePromise = this.ctx.tracker.recordMove(this.ctx.rules, isAnalysis);
    if (isAnalysis) {
      this.ctx.onStatus(
        this.statusFormatter.formatAnalysisOutcome(this.ctx.rules, this.ctx.rules.getOutcome())
      );
      if (this.ctx.analysis.isEnabled()) {
        void this.ctx.analysis.refresh(this.ctx.rules, this.ctx.navigator, this.ctx.scorer);
      }
      return;
    }
    this.ctx.botRunner.evaluatePlayerMove(
      selectedLevel,
      ply,
      uciBefore,
      playedUci,
      savePromise
    );
    const outcome = this.ctx.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.ctx.clock.stop();
      this.ctx.syncClockDisplay();
      this.ctx.botRunner.finishMatch(
        this.ctx.rules,
        outcome,
        playerColor,
        selectedLevel,
        unlockedLevel
      );
      return;
    }
    this.ctx.clock.onMoveCommitted(movedSide, this.ctx.rules.getTurn());
    this.ctx.syncClockDisplay();
    if (twoPlayers) {
      this.ctx.onStatus(
        this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, true)
      );
      this.ctx.orientation.scheduleFlipTo(this.ctx.rules.getTurn());
      return;
    }
    this.ctx.onStatus('Бот думает...');
    void this.ctx.botRunner.triggerBotMove(
      this.ctx.rules,
      this.ctx.navigator,
      this.ctx.animator,
      this.ctx.analysis,
      playerColor,
      selectedLevel,
      unlockedLevel
    );
  }
}
