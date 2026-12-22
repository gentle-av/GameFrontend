import { ChessPuzzleApiClient } from '../api/ChessPuzzleApiClient.js';
import { ChessHintAdvisor } from '../core/ChessHintAdvisor.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import {
  ChessMove,
  ChessPuzzleItem,
  PieceColor,
  PuzzlePhase,
  UserChessRatings
} from '../core/Types.js';
import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessAnalysisController } from './ChessAnalysisController.js';

export interface PuzzleRunnerCallbacks {
  onStatus: (text: string) => void;
  onSyncUi: () => void;
  onRenderCaptured: () => void;
  onLastMove: (move: ChessMove | null) => void;
  onOrientation: (color: PieceColor) => void;
  onShowHint: (advice: string) => void;
  onHideHint: () => void;
  onSolvedCountUpdated: (solvedCount: number) => void;
  onRatingsUpdated: (ratings: UserChessRatings, delta?: number) => void;
}

export class ChessPuzzleRunner {
  private api: ChessPuzzleApiClient;
  private hintAdvisor: ChessHintAdvisor = new ChessHintAdvisor();
  private active: boolean = false;
  private phase: PuzzlePhase = 'ALL';
  private currentPuzzle: ChessPuzzleItem | null = null;
  private solutionTokens: string[] = [];
  private playerStep: number = 0;
  private completedCurrent: boolean = false;
  private failedCurrent: boolean = false;
  private attemptRecorded: boolean = false;
  private loading: boolean = false;
  private verifying: boolean = false;
  private replyTimerId: number | null = null;
  private callbacks: PuzzleRunnerCallbacks;

  constructor(api: ChessPuzzleApiClient, callbacks: PuzzleRunnerCallbacks) {
    this.api = api;
    this.callbacks = callbacks;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isFailed(): boolean {
    return this.failedCurrent;
  }

  public getExpectedSolutionMoves(): string[] {
    if (this.playerStep === 0) {
      return [...this.solutionTokens];
    }
    return this.solutionTokens.slice(this.playerStep * 2);
  }

  public isLoading(): boolean {
    return this.loading || this.verifying;
  }

  public isCompleted(): boolean {
    return this.completedCurrent;
  }

  public getPhase(): PuzzlePhase {
    return this.phase;
  }

  public getCurrentPuzzle(): ChessPuzzleItem | null {
    return this.currentPuzzle;
  }

  public getPlayerColor(): PieceColor {
    return this.currentPuzzle?.player_color ?? 'w';
  }

  public stop(): void {
    this.active = false;
    this.currentPuzzle = null;
    this.solutionTokens = [];
    this.playerStep = 0;
    this.completedCurrent = false;
    this.failedCurrent = false;
    this.attemptRecorded = false;
    this.verifying = false;
    this.callbacks.onHideHint();
    if (this.replyTimerId !== null) {
      window.clearTimeout(this.replyTimerId);
      this.replyTimerId = null;
    }
  }

  public async startTraining(
    phase: PuzzlePhase,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController
  ): Promise<void> {
    this.stop();
    this.active = true;
    this.phase = phase;
    await this.loadNext(rules, navigator, animator, analysis, 0);
  }

  public retryCurrent(
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController
  ): void {
    if (!this.active || !this.currentPuzzle || this.loading || this.verifying) {
      return;
    }
    if (this.replyTimerId !== null) {
      window.clearTimeout(this.replyTimerId);
      this.replyTimerId = null;
    }
    this.applyPuzzleToBoard(this.currentPuzzle, rules, navigator, animator, analysis, true);
  }

  public async loadNext(
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController,
    excludeId?: number
  ): Promise<void> {
    if (!this.active || this.loading || this.verifying) {
      return;
    }
    if (this.replyTimerId !== null) {
      window.clearTimeout(this.replyTimerId);
      this.replyTimerId = null;
    }
    this.callbacks.onHideHint();
    this.loading = true;
    this.callbacks.onSyncUi();
    this.callbacks.onStatus('Загрузка задачи...');
    const skipId = excludeId !== undefined ? excludeId : (this.currentPuzzle?.id ?? 0);
    const res = await this.api.fetchNextPuzzle(this.phase, skipId);
    this.loading = false;
    if (!this.active) {
      return;
    }
    if (res.ratings) {
      this.callbacks.onRatingsUpdated(res.ratings);
    }
    if (res.solvedCount !== undefined) {
      this.callbacks.onSolvedCountUpdated(res.solvedCount);
    }
    if (!res.ok) {
      this.callbacks.onSyncUi();
      this.callbacks.onStatus(res.error ?? 'Сервер задач не отвечает');
      return;
    }
    if (!res.puzzle) {
      this.currentPuzzle = null;
      rules.reset();
      navigator.reset();
      this.callbacks.onLastMove(null);
      this.callbacks.onRenderCaptured();
      this.callbacks.onSyncUi();
      this.callbacks.onStatus('Подготовка задач, нажмите «Далее» через пару секунд');
      return;
    }
    this.applyPuzzleToBoard(res.puzzle, rules, navigator, animator, analysis, false);
  }

  public showSolutionHint(rules: ChessRules, analysis: ChessAnalysisController): boolean {
    void analysis;
    if (!this.active || !this.currentPuzzle || this.completedCurrent) {
      return false;
    }
    const idx = this.playerStep * 2;
    const expectedUci = this.solutionTokens[idx] ?? this.solutionTokens[0];
    if (!expectedUci) {
      return false;
    }
    const advice = this.hintAdvisor.buildAdvice(rules, expectedUci);
    this.callbacks.onShowHint(advice);
    return true;
  }

  public handlePlayerMove(
    move: ChessMove,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController
  ): void {
    void move;
    if (
      !this.active ||
      !this.currentPuzzle ||
      this.completedCurrent ||
      this.loading ||
      this.verifying
    ) {
      return;
    }
    analysis.clearArrows();
    this.callbacks.onHideHint();
    const puzzle = this.currentPuzzle;
    const nextStep = this.playerStep + 1;
    const outcome = rules.getOutcome();
    if (outcome.status === 'CHECKMATE') {
      this.playerStep = nextStep;
      this.finishPuzzleAttempt(true, rules, navigator, analysis);
      return;
    }
    if (puzzle.phase === 'MATE_1') {
      this.finishPuzzleAttempt(false, rules, navigator, analysis);
      return;
    }
    if (outcome.status === 'STALEMATE' || outcome.status === 'DRAW_INSUFFICIENT') {
      this.finishPuzzleAttempt(false, rules, navigator, analysis);
      return;
    }
    this.verifying = true;
    this.callbacks.onSyncUi();
    this.callbacks.onStatus('Stockfish проверяет ход...');
    const uciAfter = rules.getUciHistory();
    void this.api.verifyMove(puzzle.fen, puzzle.phase, uciAfter, nextStep).then(res => {
      this.verifying = false;
      if (!this.active || this.currentPuzzle?.id !== puzzle.id || this.completedCurrent) {
        return;
      }
      if (!res.ok || !res.valid) {
        this.finishPuzzleAttempt(false, rules, navigator, analysis);
        return;
      }
      this.playerStep = nextStep;
      if (res.solved || !res.replyUci) {
        this.finishPuzzleAttempt(true, rules, navigator, analysis);
        return;
      }
      this.callbacks.onStatus('Верно! Ответ соперника...');
      this.callbacks.onSyncUi();
      const replyUci = res.replyUci;
      this.replyTimerId = window.setTimeout(() => {
        this.replyTimerId = null;
        if (!this.active || this.currentPuzzle?.id !== puzzle.id || this.completedCurrent) {
          return;
        }
        const oppPiece = rules.getPiece(
          replyUci.charCodeAt(0) - 97,
          replyUci.charCodeAt(1) - 49
        );
        const applied = rules.makeUciMove(replyUci);
        if (!applied) {
          this.finishPuzzleAttempt(true, rules, navigator, analysis);
          return;
        }
        navigator.recordLatestMove(rules);
        this.callbacks.onLastMove(applied);
        if (oppPiece) {
          animator.animateMove(oppPiece, applied, 180);
        }
        this.callbacks.onRenderCaptured();
        this.callbacks.onSyncUi();
        if (rules.getOutcome().status !== 'PLAYING') {
          this.finishPuzzleAttempt(true, rules, navigator, analysis);
        } else {
          this.callbacks.onStatus(this.formatPromptStatus());
        }
      }, 280);
    });
  }

  private applyPuzzleToBoard(
    puzzle: ChessPuzzleItem,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController,
    isRetry: boolean = false
  ): void {
    this.currentPuzzle = puzzle;
    this.solutionTokens = puzzle.solution_uci.trim().split(/\s+/).filter(Boolean);
    this.playerStep = 0;
    this.completedCurrent = false;
    this.failedCurrent = false;
    if (!isRetry) {
      this.attemptRecorded = false;
    }
    this.callbacks.onHideHint();
    analysis.reset();
    animator.reset();
    rules.loadFromFen(puzzle.fen);
    navigator.reset();
    this.callbacks.onOrientation(puzzle.player_color);
    this.callbacks.onLastMove(null);
    this.callbacks.onRenderCaptured();
    this.callbacks.onSyncUi();
    this.callbacks.onStatus(this.formatPromptStatus());
  }

  private finishPuzzleAttempt(
    solved: boolean,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    analysis: ChessAnalysisController
  ): void {
    this.completedCurrent = true;
    this.failedCurrent = !solved;
    this.callbacks.onHideHint();
    analysis.clearArrows();
    this.callbacks.onSyncUi();
    const puzzle = this.currentPuzzle;
    const phaseLabel = this.getPhaseLabel(puzzle?.phase ?? 'WIN_PIECE');
    const shouldRecord = Boolean(puzzle) && !this.attemptRecorded;
    if (puzzle && shouldRecord) {
      this.attemptRecorded = true;
      void this.api.recordAttempt(puzzle.id, solved).then(res => {
        if (res.solvedCount !== undefined) {
          this.callbacks.onSolvedCountUpdated(res.solvedCount);
        }
        if (res.ratings) {
          this.callbacks.onRatingsUpdated(res.ratings, res.ratingDelta);
        }
        if (!this.active || this.currentPuzzle?.id !== puzzle.id) {
          return;
        }
        const delta = res.ratingDelta ?? 0;
        const deltaText = delta === 0 ? '' : delta > 0 ? ` (+${delta})` : ` (${delta})`;
        if (solved) {
          this.callbacks.onStatus(
            `✅ Решено${deltaText}! (${phaseLabel}) • Нажмите «Далее»`
          );
        } else {
          this.callbacks.onStatus(
            `❌ Неверно${deltaText} (${phaseLabel}) • Нажмите «Перерешать», «Анализ» или «Далее»`
          );
        }
      });
    }
    if (solved) {
      this.callbacks.onStatus(`✅ Решено! (${phaseLabel}) • Нажмите «Далее»`);
    } else {
      this.callbacks.onStatus(
        `❌ Неверно (${phaseLabel}) • Нажмите «Перерешать», «Анализ» или «Далее»`
      );
    }
    if (analysis.isEnabled()) {
      void analysis.refresh(rules, navigator, null as never);
    }
  }

  private formatPromptStatus(): string {
    if (!this.currentPuzzle) {
      return 'Выберите задачу';
    }
    const sideLabel = this.currentPuzzle.player_color === 'w' ? 'Ход белых' : 'Ход чёрных';
    const totalPlayerMoves = this.getExpectedTotalMoves(this.currentPuzzle.phase);
    const currentMoveNum = this.playerStep + 1;
    const stepTag = totalPlayerMoves > 1 ? ` • ход ${currentMoveNum}/${totalPlayerMoves}` : '';
    const hint = this.currentPuzzle.theme_hint || this.getPhaseLabel(this.currentPuzzle.phase);
    return `${hint}${stepTag} • ${sideLabel}`;
  }

  private getExpectedTotalMoves(phase: Exclude<PuzzlePhase, 'ALL'>): number {
    if (phase === 'MATE_1') {
      return 1;
    }
    if (phase === 'MATE_3') {
      return 3;
    }
    return 2;
  }

  private getPhaseLabel(phase: Exclude<PuzzlePhase, 'ALL'>): string {
    if (phase === 'MATE_1') {
      return 'Мат в 1 ход';
    }
    if (phase === 'MATE_2') {
      return 'Мат в 2 хода';
    }
    if (phase === 'MATE_3') {
      return 'Мат в 3 хода';
    }
    return 'Выигрыш фигуры';
  }
}
