import { ChessPuzzleApiClient } from '../api/ChessPuzzleApiClient.js';
import { ChessHintAdvisor } from '../core/ChessHintAdvisor.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import {
  ChessMove,
  ChessPuzzleItem,
  ChessPuzzleSummary,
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
  onSummaryUpdated: (summary: ChessPuzzleSummary) => void;
  onRatingsUpdated: (ratings: UserChessRatings, delta?: number) => void;
}

export class ChessPuzzleRunner {
  private api: ChessPuzzleApiClient;
  private hintAdvisor: ChessHintAdvisor = new ChessHintAdvisor();
  private active: boolean = false;
  private phase: PuzzlePhase = 'ALL';
  private currentPuzzle: ChessPuzzleItem | null = null;
  private solutionTokens: string[] = [];
  private solutionStep: number = 0;
  private completedCurrent: boolean = false;
  private loading: boolean = false;
  private replyTimerId: number | null = null;
  private callbacks: PuzzleRunnerCallbacks;

  constructor(api: ChessPuzzleApiClient, callbacks: PuzzleRunnerCallbacks) {
    this.api = api;
    this.callbacks = callbacks;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isLoading(): boolean {
    return this.loading;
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
    this.solutionStep = 0;
    this.completedCurrent = false;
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

  public async scanGamesForPuzzles(
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController
  ): Promise<void> {
    if (this.loading) {
      return;
    }
    this.loading = true;
    this.callbacks.onSyncUi();
    this.callbacks.onStatus('Stockfish проверяет ваши ошибки в партиях...');
    const res = await this.api.generateFromHistory();
    this.loading = false;
    if (!this.active) {
      return;
    }
    if (res.ratings) {
      this.callbacks.onRatingsUpdated(res.ratings);
    }
    if (res.summary) {
      this.callbacks.onSummaryUpdated(res.summary);
    }
    if (!res.ok) {
      this.callbacks.onStatus(res.error ?? 'Ошибка генерации задач');
      this.callbacks.onSyncUi();
      return;
    }
    if (res.scannedGames === 0) {
      this.callbacks.onStatus('Все партии с ошибками уже проверены');
      this.callbacks.onSyncUi();
      return;
    }
    if (res.created > 0) {
      this.callbacks.onStatus(`Найдено задач с ясным выигрышем: ${res.created}`);
    } else {
      this.callbacks.onStatus(`Проверено партий: ${res.scannedGames}, ясных выигрышей в 2-3 хода нет`);
    }
    await this.loadNext(rules, navigator, animator, analysis, this.currentPuzzle?.id ?? 0);
  }

  public async loadNext(
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController,
    excludeId?: number
  ): Promise<void> {
    if (!this.active || this.loading) {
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
    if (res.summary) {
      this.callbacks.onSummaryUpdated(res.summary);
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
      this.callbacks.onStatus('Задач пока нет — нажмите «⚡ Собрать»');
      return;
    }
    this.applyPuzzleToBoard(res.puzzle, rules, navigator, animator, analysis);
  }

  public showSolutionHint(rules: ChessRules, analysis: ChessAnalysisController): boolean {
    void analysis;
    if (!this.active || !this.currentPuzzle || this.completedCurrent) {
      return false;
    }
    const expectedUci = this.solutionTokens[this.solutionStep];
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
    if (!this.active || !this.currentPuzzle || this.completedCurrent || this.loading) {
      return;
    }
    const uciAfter = rules.getUciHistory();
    const playedUci = uciAfter[uciAfter.length - 1];
    const expectedUci = this.solutionTokens[this.solutionStep];
    if (!expectedUci) {
      return;
    }
    const isMatch =
      playedUci === expectedUci ||
      (playedUci.length === 5 && expectedUci.length === 4 && playedUci.startsWith(expectedUci));
    if (!isMatch) {
      this.finishPuzzleAttempt(false, rules, navigator, analysis);
      return;
    }
    analysis.clearArrows();
    this.callbacks.onHideHint();
    this.solutionStep += 1;
    if (this.solutionStep >= this.solutionTokens.length) {
      this.finishPuzzleAttempt(true, rules, navigator, analysis);
      return;
    }
    const opponentReplyUci = this.solutionTokens[this.solutionStep];
    this.callbacks.onStatus('Верно! Ответ соперника...');
    this.replyTimerId = window.setTimeout(() => {
      this.replyTimerId = null;
      if (!this.active || !this.currentPuzzle || this.completedCurrent) {
        return;
      }
      const oppPiece = rules.getPiece(
        opponentReplyUci.charCodeAt(0) - 97,
        opponentReplyUci.charCodeAt(1) - 49
      );
      const applied = rules.makeUciMove(opponentReplyUci);
      if (!applied) {
        this.finishPuzzleAttempt(true, rules, navigator, analysis);
        return;
      }
      navigator.recordLatestMove(rules);
      this.solutionStep += 1;
      this.callbacks.onLastMove(applied);
      if (oppPiece) {
        animator.animateMove(oppPiece, applied, 180);
      }
      this.callbacks.onRenderCaptured();
      this.callbacks.onSyncUi();
      if (this.solutionStep >= this.solutionTokens.length) {
        this.finishPuzzleAttempt(true, rules, navigator, analysis);
      } else {
        this.callbacks.onStatus(this.formatPromptStatus());
      }
    }, 320);
  }

  private applyPuzzleToBoard(
    puzzle: ChessPuzzleItem,
    rules: ChessRules,
    navigator: ChessSessionNavigator,
    animator: ChessBoardAnimator,
    analysis: ChessAnalysisController
  ): void {
    this.currentPuzzle = puzzle;
    this.solutionTokens = puzzle.solution_uci.trim().split(/\s+/).filter(Boolean);
    this.solutionStep = 0;
    this.completedCurrent = false;
    this.callbacks.onHideHint();
    analysis.reset();
    animator.reset();
    const initialMoves = puzzle.initial_uci_moves.trim().split(/\s+/).filter(Boolean);
    const lastMove = rules.loadFromUciList(initialMoves);
    navigator.buildLinearFromRules(rules);
    if (lastMove) {
      const movedPiece = rules.getPiece(lastMove.to.file, lastMove.to.rank);
      if (movedPiece) {
        animator.animateMove(movedPiece, lastMove, 200);
      }
    }
    this.callbacks.onOrientation(puzzle.player_color);
    this.callbacks.onLastMove(lastMove);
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
    this.callbacks.onHideHint();
    analysis.clearArrows();
    this.callbacks.onSyncUi();
    const puzzle = this.currentPuzzle;
    const phaseLabel = this.getPhaseLabel(puzzle?.phase ?? 'MIDDLEGAME');
    if (puzzle) {
      void this.api.recordAttempt(puzzle.id, solved).then(res => {
        if (res.summary) {
          this.callbacks.onSummaryUpdated(res.summary);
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
            `✅ Решено${deltaText}! (${phaseLabel}) • Нажмите «Следующая»`
          );
        } else {
          this.callbacks.onStatus(
            `❌ Неверно — поражение${deltaText} (${phaseLabel}) • Нажмите «Следующая»`
          );
        }
      });
    }
    if (solved) {
      this.callbacks.onStatus(`✅ Решено! (${phaseLabel}) • Нажмите «Следующая»`);
    } else {
      this.callbacks.onStatus(`❌ Неверно — поражение (${phaseLabel}) • Нажмите «Следующая»`);
    }
    if (analysis.isEnabled()) {
      void analysis.refresh(rules, navigator, null as never);
    }
  }

  private formatPromptStatus(): string {
    if (!this.currentPuzzle) {
      return 'Выберите задачу';
    }
    const sideLabel = this.currentPuzzle.player_color === 'w' ? 'Белых' : 'Чёрных';
    const totalPlayerMoves = Math.max(1, Math.ceil(this.solutionTokens.length / 2));
    const currentMoveNum = Math.floor(this.solutionStep / 2) + 1;
    const movesLabel = totalPlayerMoves === 2 ? 'в 2 хода' : `в ${totalPlayerMoves} хода`;
    const stepTag = totalPlayerMoves > 1 ? ` • ход ${currentMoveNum}/${totalPlayerMoves}` : '';
    const hint = this.currentPuzzle.theme_hint || `Выигрыш ${movesLabel}`;
    return `${hint}${stepTag} (${sideLabel})`;
  }

  private getPhaseLabel(phase: Exclude<PuzzlePhase, 'ALL'>): string {
    if (phase === 'OPENING') {
      return 'Дебют';
    }
    if (phase === 'ENDGAME') {
      return 'Эндшпиль';
    }
    return 'Миттельшпиль';
  }
}
