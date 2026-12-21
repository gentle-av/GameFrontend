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

  public toggleEngineAnalysis(): void {
    if (this.ctx.engine.isThinking()) {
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
      this.ctx.onStatus('Обдумывание: ходите за обе стороны');
      this.ctx.analysis.enableAndStart(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.scorer,
        this.ctx.getCurrentLevel()
      );
      return;
    }
    this.ctx.setLastMove(res.lastMove);
    if (this.ctx.isTwoPlayers() && !this.ctx.navigator.isReplayMode()) {
      this.ctx.orientation.setOrientation(this.ctx.rules.getTurn());
    }
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    if (this.ctx.navigator.isReplayMode()) {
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
    if (outcome.statusText !== null) {
      this.ctx.onStatus(outcome.statusText);
    }
    if (this.ctx.analysis.isEnabled()) {
      void this.ctx.analysis.refresh(this.ctx.rules, this.ctx.navigator, this.ctx.scorer);
    }
  }
}
