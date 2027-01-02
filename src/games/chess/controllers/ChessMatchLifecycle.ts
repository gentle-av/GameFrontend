import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import {
  MAX_CHESS_LEVEL,
  PUZZLE_TRAINING_LEVEL,
  PVP_ONLINE_LEVEL,
  TWO_PLAYERS_LEVEL
} from '../core/ChessLevels.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';
import { ChessPalette, pickRandomChessPalette } from '../core/ChessTheme.js';
import {
  ActiveChessSession,
  ChessMove,
  PieceColor,
  PuzzlePhase,
  PvpMatch,
  SavedChessGame
} from '../core/Types.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessBannerState } from '../renderers/ChessGameOverOverlay.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';
import { ChessBotMatchRunner } from './ChessBotMatchRunner.js';
import { ChessClockController } from './ChessClockController.js';
import { ChessMoveScorer } from './ChessMoveScorer.js';
import { ChessPuzzleRunner } from './ChessPuzzleRunner.js';
import { ChessPvpMatchRunner } from './ChessPvpMatchRunner.js';
import { ChessSessionTracker } from './ChessSessionTracker.js';

export interface LifecycleStateAccess {
  rules: ChessRules;
  navigator: ChessSessionNavigator;
  animator: ChessBoardAnimator;
  orientation: ChessBoardOrientation;
  tracker: ChessSessionTracker;
  scorer: ChessMoveScorer;
  analysis: ChessAnalysisController;
  botRunner: ChessBotMatchRunner;
  pvpRunner: ChessPvpMatchRunner;
  puzzleRunner: ChessPuzzleRunner;
  clock: ChessClockController;
  syncClockDisplay: () => void;
  getPalette: () => ChessPalette;
  setPalette: (palette: ChessPalette) => void;
  getCurrentLevel: () => number;
  setCurrentLevel: (level: number) => void;
  setLastMove: (move: ChessMove | null) => void;
  setGameOverBanner: (banner: ChessBannerState | null) => void;
  isFinished: () => boolean;
  setFinished: (finished: boolean) => void;
  hasMoves: () => boolean;
  isTwoPlayers: () => boolean;
  clearTransient: (keepAnalysis: boolean) => void;
  renderCaptured: () => void;
  startRenderLoop: () => void;
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onScoreChanged: (score: number, delta: number | null) => void;
  onMatchFinished?: (score: number, unlockedLevel: number, movesCount: number) => void;
}

export class ChessMatchLifecycle {
  private ctx: LifecycleStateAccess;
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();

  constructor(ctx: LifecycleStateAccess) {
    this.ctx = ctx;
  }

  public startPuzzleTraining(phase: PuzzlePhase): void {
    this.ctx.pvpRunner.clear();
    this.ctx.clearTransient(false);
    this.ctx.clock.stop();
    this.ctx.syncClockDisplay();
    this.ctx.tracker.detach();
    this.ctx.scorer.reset();
    this.ctx.setGameOverBanner(null);
    this.ctx.setCurrentLevel(PUZZLE_TRAINING_LEVEL);
    this.ctx.setPalette(pickRandomChessPalette(this.ctx.getPalette().id));
    this.ctx.setFinished(false);
    this.ctx.onScoreChanged(0, null);
    this.ctx.startRenderLoop();
    void this.ctx.puzzleRunner.startTraining(
      phase,
      this.ctx.rules,
      this.ctx.navigator,
      this.ctx.animator,
      this.ctx.analysis
    );
  }

  public startPvpMatch(match: PvpMatch, myUserId: number): void {
    this.ctx.puzzleRunner.stop();
    this.ctx.clearTransient(false);
    this.ctx.clock.stop();
    this.ctx.syncClockDisplay();
    this.ctx.tracker.detach();
    this.ctx.setGameOverBanner(null);
    const attached = this.ctx.pvpRunner.attach(match, myUserId);
    this.ctx.setCurrentLevel(PVP_ONLINE_LEVEL);
    this.ctx.setPalette(pickRandomChessPalette(this.ctx.getPalette().id));
    this.ctx.rules.reset();
    this.ctx.navigator.reset();
    this.ctx.animator.reset();
    this.ctx.scorer.reset();
    this.ctx.setFinished(attached.isFinished);
    this.ctx.orientation.setOrientation(attached.playerColor);
    const uciTokens = match.uci_moves.trim().split(/\s+/).filter(Boolean);
    this.ctx.setLastMove(this.ctx.rules.loadFromUciList(uciTokens));
    this.ctx.navigator.buildLinearFromRules(this.ctx.rules);
    this.ctx.onScoreChanged(0, null);
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    this.ctx.startRenderLoop();
    this.ctx.onStatus(this.ctx.pvpRunner.formatStatus(this.ctx.rules, this.ctx.isFinished()));
  }

  public syncPvpMatch(match: PvpMatch): void {
    const syncRes = this.ctx.pvpRunner.sync(
      match,
      this.ctx.rules,
      this.ctx.navigator,
      this.ctx.animator
    );
    if (!syncRes.isCurrentMatch) {
      return;
    }
    if (syncRes.boardUpdated) {
      if (syncRes.lastMove) {
        this.ctx.setLastMove(syncRes.lastMove);
      }
      this.ctx.renderCaptured();
      this.ctx.onSyncUi();
    }
    if (syncRes.becameFinished && !this.ctx.isFinished()) {
      this.ctx.setFinished(true);
      this.ctx.onSyncUi();
    }
    this.ctx.onStatus(this.ctx.pvpRunner.formatStatus(this.ctx.rules, this.ctx.isFinished()));
  }

  public startNew(playerColor: PieceColor, selectedLevel: number, abandonCurrent: boolean): void {
    this.ctx.puzzleRunner.stop();
    this.ctx.pvpRunner.clear();
    this.ctx.clearTransient(false);
    this.ctx.clock.reset();
    this.ctx.syncClockDisplay();
    this.ctx.setGameOverBanner(null);
    this.ctx.setCurrentLevel(selectedLevel);
    this.ctx.setPalette(pickRandomChessPalette(this.ctx.getPalette().id));
    this.ctx.rules.reset();
    this.ctx.navigator.reset();
    this.ctx.animator.reset();
    this.ctx.scorer.reset();
    this.ctx.setLastMove(null);
    this.ctx.setFinished(false);
    this.ctx.orientation.setOrientation(this.ctx.isTwoPlayers() ? 'w' : playerColor);
    void this.ctx.tracker.beginNewSession(
      selectedLevel,
      playerColor,
      abandonCurrent && !this.ctx.navigator.isReplayMode()
    );
    this.ctx.onScoreChanged(0, null);
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    this.ctx.startRenderLoop();
    if (this.ctx.isTwoPlayers()) {
      this.ctx.tracker.markTurnStart();
      this.ctx.onStatus('Вдвоём • Ход Белых');
      return;
    }
    if (playerColor === 'b') {
      this.ctx.clock.startSide('w');
      this.ctx.syncClockDisplay();
      this.ctx.onStatus('Ход бота...');
      void this.ctx.botRunner.triggerBotMove(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.animator,
        this.ctx.analysis,
        playerColor,
        selectedLevel
      );
    } else {
      this.ctx.tracker.markTurnStart();
      this.ctx.onStatus('Ваш ход (Белые)');
    }
  }

  public resumeSession(session: ActiveChessSession, unlockedLevel: number): void {
    this.ctx.puzzleRunner.stop();
    this.ctx.pvpRunner.clear();
    this.ctx.clearTransient(false);
    this.ctx.clock.reset();
    this.ctx.syncClockDisplay();
    this.ctx.setGameOverBanner(null);
    this.ctx.setPalette(pickRandomChessPalette(this.ctx.getPalette().id));
    this.ctx.animator.reset();
    const playerColor: PieceColor = session.player_color === 'b' ? 'b' : 'w';
    const level =
      session.level === TWO_PLAYERS_LEVEL
        ? TWO_PLAYERS_LEVEL
        : Math.min(MAX_CHESS_LEVEL, Math.max(1, session.level));
    this.ctx.setCurrentLevel(level);
    this.ctx.setLastMove(
      this.ctx.navigator.restoreActiveSession(session, this.ctx.rules, this.ctx.animator)
    );
    this.ctx.tracker.attachExistingSession(
      session.id,
      level,
      playerColor,
      session.hints_used ?? 0
    );
    this.ctx.scorer.restore(session.move_score ?? 0, session.move_evals ?? []);
    this.ctx.setFinished(false);
    this.ctx.orientation.setOrientation(
      this.ctx.isTwoPlayers() ? this.ctx.rules.getTurn() : playerColor
    );
    this.ctx.onScoreChanged(this.ctx.scorer.getScore(), this.ctx.scorer.getLastDelta());
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    this.ctx.startRenderLoop();
    const outcome = this.ctx.rules.getOutcome();
    if (outcome.status !== 'PLAYING') {
      this.ctx.botRunner.finishMatch(this.ctx.rules, outcome, playerColor, level, unlockedLevel);
      return;
    }
    this.ctx.clock.startSide(this.ctx.rules.getTurn());
    this.ctx.syncClockDisplay();
    if (this.ctx.isTwoPlayers()) {
      this.ctx.tracker.markTurnStart();
      this.ctx.onStatus(
        `Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, true)}`
      );
      return;
    }
    if (this.ctx.rules.getTurn() !== playerColor) {
      this.ctx.onStatus('Продолжение партии • Ход бота...');
      void this.ctx.botRunner.triggerBotMove(
        this.ctx.rules,
        this.ctx.navigator,
        this.ctx.animator,
        this.ctx.analysis,
        playerColor,
        level,
        unlockedLevel
      );
    } else {
      this.ctx.tracker.markTurnStart();
      this.ctx.onStatus(
        `Партия восстановлена • ${this.statusFormatter.formatPlayerTurn(this.ctx.rules, playerColor, false)}`
      );
    }
  }

  public resign(playerColor: PieceColor, unlockedLevel: number): void {
    if (
      this.ctx.puzzleRunner.isActive() ||
      this.ctx.isFinished() ||
      this.ctx.navigator.isAnalysisOrReplay() ||
      !this.ctx.hasMoves()
    ) {
      return;
    }
    this.ctx.clock.stop();
    this.ctx.syncClockDisplay();
    if (this.ctx.pvpRunner.isActive()) {
      this.ctx.clearTransient(false);
      this.ctx.setFinished(true);
      this.ctx.onStatus('Вы сдались в PvP-партии');
      this.ctx.onSyncUi();
      this.ctx.pvpRunner.resign();
      return;
    }
    this.ctx.clearTransient(false);
    this.ctx.setFinished(true);
    const uciMoves = this.ctx.rules.getUciHistory();
    const movesCount = Math.ceil(uciMoves.length / 2);
    if (this.ctx.isTwoPlayers()) {
      const loserSide = this.ctx.rules.getTurn();
      const winnerLabel = loserSide === 'w' ? 'Чёрные' : 'Белые';
      const resultCode = loserSide === playerColor ? 'LOSS' : 'WIN';
      const score = Math.max(0, this.ctx.scorer.getScore());
      this.ctx.onScoreChanged(score, null);
      this.ctx.onStatus(`Сдача! Победили ${winnerLabel}`);
      this.ctx.onSyncUi();
      void this.ctx.tracker.completeSession(
        resultCode,
        score,
        movesCount,
        uciMoves.join(' '),
        this.ctx.rules.getSanHistory().join(' ')
      );
      return;
    }
    const score = Math.round(Math.max(0, this.ctx.scorer.getScore()) * 0.5);
    this.ctx.onScoreChanged(score, null);
    this.ctx.onStatus('Вы сдались');
    this.ctx.onSyncUi();
    this.ctx.onMatchFinished?.(score, unlockedLevel, movesCount);
    void this.ctx.tracker.completeSession(
      'LOSS',
      score,
      movesCount,
      uciMoves.join(' '),
      this.ctx.rules.getSanHistory().join(' ')
    );
  }

  public loadReplay(item: SavedChessGame): void {
    this.ctx.puzzleRunner.stop();
    this.ctx.pvpRunner.clear();
    this.ctx.clearTransient(false);
    this.ctx.clock.stop();
    this.ctx.syncClockDisplay();
    this.ctx.tracker.detach();
    this.ctx.scorer.reset();
    this.ctx.setGameOverBanner(null);
    this.ctx.setCurrentLevel(
      item.level === TWO_PLAYERS_LEVEL
        ? TWO_PLAYERS_LEVEL
        : Math.min(MAX_CHESS_LEVEL, Math.max(1, item.level))
    );
    this.ctx.orientation.setOrientation(item.player_color === 'b' ? 'b' : 'w');
    this.ctx.setFinished(true);
    this.ctx.setLastMove(
      this.ctx.navigator.loadReplay(item, this.ctx.rules, this.ctx.animator)
    );
    this.ctx.onScoreChanged(item.score, null);
    this.ctx.onSyncUi();
    this.ctx.renderCaptured();
    this.ctx.startRenderLoop();
    const label = this.ctx.isTwoPlayers() ? 'Вдвоём' : `Ур. ${item.level}`;
    this.ctx.onStatus(`Повтор партии (${label})`);
  }
}
