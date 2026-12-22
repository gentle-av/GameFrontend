import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';
import { ChessMove, PieceColor } from '../core/Types.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBotMatchRunner } from './ChessBotMatchRunner.js';
import { ChessEngineCoordinator } from './ChessEngineCoordinator.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPuzzleRunner } from './ChessPuzzleRunner.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';

export type NavigationFn = (
  rules: ChessRules,
  anim: ChessBoardAnimator,
  last: ChessMove | null,
  fin: boolean,
  col: PieceColor,
  twoPlayers: boolean
) => { changed: boolean; lastMove: ChessMove | null; statusText: string | null };

export interface NavigationHandlerContext {
  rules: ChessRules;
  navigator: ChessSessionNavigator;
  selection: ChessBoardSelection;
  animator: ChessBoardAnimator;
  orientation: ChessBoardOrientation;
  engine: ChessEngineCoordinator;
  tracker: ChessSessionTracker;
  scorer: ChessMoveScorer;
  analysis: ChessAnalysisController;
  botRunner: ChessBotMatchRunner;
  pvpRunner: ChessPvpMatchRunner;
  puzzleRunner: ChessPuzzleRunner;
  getLastMove: () => ChessMove | null;
  setLastMove: (move: ChessMove | null) => void;
  getCurrentLevel: () => number;
  isFinished: () => boolean;
  isTwoPlayers: () => boolean;
  clearTransient: (keepAnalysis: boolean) => void;
  renderCaptured: () => void;
  onShowPromotion: (show: boolean) => void;
  onStatus: (text: string) => void;
  onSyncUi: () => void;
}

export class ChessBoardNavigationHandler {
  private ctx: NavigationHandlerContext;
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();

  constructor(ctx: NavigationHandlerContext) {
    this.ctx = ctx;
  }

  public undoMove(playerColor: PieceColor): void {
    if (
      this.ctx.isFinished() ||
      this.ctx.pvpRunner.isActive() ||
      this.ctx.navigator.isAnalysisOrReplay() ||
      !this.ctx.tracker.hasUndosRemaining()
    ) {
      return;
    }
    const uciHistory = this.ctx.rules.getUciHistory();
    if (uciHistory.length === 0) {
      return;
    }
    const twoPlayers = this.ctx.isTwoPlayers();
    const wasBotThinking = this.ctx.engine.isThinking();
    let pliesToUndo = 1;
    if (
      !twoPlayers &&
      !wasBotThinking &&
      this.ctx.rules.getTurn() === playerColor &&
      uciHistory.length >= 2
    ) {
      pliesToUndo = 2;
    }
    if (!twoPlayers && playerColor === 'b' && uciHistory.length <= 1) {
      return;
    }
    const targetPly = Math.max(0, uciHistory.length - pliesToUndo);
    const prevLastMove = this.ctx.getLastMove();
    this.ctx.clearTransient(false);
    const newLastMove = this.ctx.rules.loadFromUciList(uciHistory, targetPly);
    this.ctx.navigator.buildLinearFromRules(this.ctx.rules);
    if (pliesToUndo === 1 && prevLastMove) {
      this.ctx.animator.animateUndoMove(this.ctx.rules, prevLastMove, 155);
    } else {
      this.ctx.animator.triggerJumpFlash();
    }
    this.ctx.setLastMove(newLastMove);
    this.ctx.scorer.truncateAfterPly(targetPly);
    void this.ctx.tracker.undoToRulesState(this.ctx.rules);
    if (twoPlayers) {
      this.ctx.orientation.setOrientation(this.ctx.rules.getTurn());
    }
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    const rem = this.ctx.tracker.getUndosRemaining();
    this.ctx.onStatus(
      `Ход отменён (осталось отмен: ${rem}) • ${this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, twoPlayers)}`
    );
  }

  public toggleEngineAnalysis(): void {
    if (this.ctx.engine.isThinking()) {
      return;
    }
    if (this.ctx.puzzleRunner.isActive() && this.ctx.puzzleRunner.isFailed()) {
      if (!this.ctx.analysis.isEnabled() && this.ctx.navigator.getNavFlags().atEnd) {
        const navOutcome = this.ctx.navigator.stepBackward(
          this.ctx.rules,
          this.ctx.animator,
          this.ctx.getLastMove(),
          true,
          this.ctx.puzzleRunner.getPlayerColor(),
          false
        );
        if (navOutcome.changed) {
          this.ctx.setLastMove(navOutcome.lastMove);
          this.ctx.renderCaptured();
        }
      }
      this.ctx.analysis.togglePuzzleSolution(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.puzzleRunner.getExpectedSolutionMoves()
      );
      return;
    }
    if (!this.ctx.navigator.isReplayMode()) {
      return;
    }
    this.ctx.analysis.toggle(
      this.ctx.rules,
      this.ctx.navigator,
      this.ctx.scorer,
      this.ctx.getCurrentLevel()
    );
  }

  public toggleAnalysis(playerColor: PieceColor, selectedLevel: number): void {
    this.ctx.clearTransient(false);
    const res = this.ctx.navigator.toggleAnalysis(this.ctx.rules, this.ctx.animator);
    if (!res) {
      return;
    }
    this.ctx.tracker.markTurnStart();
    if (res.entered) {
      this.ctx.onSyncUi();
      this.ctx.onStatus('Обдумывание: ходите за обе стороны');
      return;
    }
    this.ctx.setLastMove(res.lastMove);
    if (this.ctx.isTwoPlayers() && !this.ctx.navigator.isReplayMode()) {
      this.ctx.orientation.setOrientation(this.ctx.rules.getTurn());
    }
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    if (this.ctx.puzzleRunner.isActive()) {
      this.ctx.onStatus(
        this.ctx.puzzleRunner.isFailed()
          ? '❌ Неверно • Нажмите «Перерешать», «Анализ» или «Далее»'
          : '✅ Решено! • Нажмите «Далее»'
      );
    } else if (this.ctx.navigator.isReplayMode()) {
      this.ctx.onStatus('Повтор партии (выберите ход)');
    } else if (this.ctx.isFinished()) {
      this.ctx.onStatus('Партия завершена');
    } else if (this.ctx.isTwoPlayers()) {
      this.ctx.onStatus(
        this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, true)
      );
    } else if (this.ctx.rules.getTurn() !== playerColor) {
      this.ctx.onStatus('Бот думает...');
      void this.ctx.botRunner.triggerBotMove(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.animator,
        this.ctx.analysis,
        playerColor,
        selectedLevel
      );
    } else {
      this.ctx.onStatus(
        this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, false)
      );
    }
  }

  public navigate(fn: NavigationFn, playerColor: PieceColor): void {
    const effectiveColor = this.ctx.pvpRunner.isActive()
      ? this.ctx.pvpRunner.getPlayerColor()
      : playerColor;
    const outcome = fn(
      this.ctx.rules,
      this.ctx.animator,
      this.ctx.getLastMove(),
      this.ctx.isFinished(),
      effectiveColor,
      this.ctx.isTwoPlayers()
    );
    if (!outcome.changed) {
      return;
    }
    this.ctx.orientation.cancelScheduledFlip();
    this.ctx.selection.clear();
    this.ctx.analysis.clearArrows();
    this.ctx.onShowPromotion(false);
    this.ctx.setLastMove(outcome.lastMove);
    if (
      this.ctx.isTwoPlayers() &&
      !this.ctx.navigator.isAnalysisOrReplay() &&
      !this.ctx.isFinished()
    ) {
      this.ctx.orientation.setOrientation(this.ctx.rules.getTurn());
    }
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    if (this.ctx.pvpRunner.isActive()) {
      this.ctx.onStatus(this.ctx.pvpRunner.formatStatus(this.ctx.rules, this.ctx.isFinished()));
      return;
    }
    if (!this.ctx.puzzleRunner.isActive() && outcome.statusText !== null) {
      this.ctx.onStatus(outcome.statusText);
    }
    if (this.ctx.analysis.isEnabled() && !this.ctx.puzzleRunner.isActive()) {
      void this.ctx.analysis.refresh(this.ctx.rules, this.ctx.navigator, this.ctx.scorer);
    }
  }
}
