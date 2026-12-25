import { ApiClient } from '../../core/http/ApiClient.js';
import { GoApiClient } from './api/GoApiClient.js';
import { GoSessionApiClient, GoSessionDetail, SavedGoMove } from './api/GoSessionApiClient.js';
import { GoHintAdvisor } from './core/GoHintAdvisor.js';
import { GoRules } from './core/GoRules.js';
import { BoardSize, GoPoint, StoneColor } from './core/GoTypes.js';
import { GoBoardRenderer } from './renderers/GoBoardRenderer.js';
import { GoHistoryModal } from './ui/GoHistoryModal.js';

export interface GoUiElements {
  rootElement: HTMLElement;
  canvas: HTMLCanvasElement;
  sizeSelect: HTMLSelectElement;
  levelSelect: HTMLSelectElement;
  colorButton: HTMLButtonElement;
  passButton: HTMLButtonElement;
  hintButton: HTMLButtonElement;
  resignButton: HTMLButtonElement;
  historyButton: HTMLButtonElement;
  newGameButton: HTMLButtonElement;
  navFirstButton: HTMLButtonElement;
  navPrevButton: HTMLButtonElement;
  navNextButton: HTMLButtonElement;
  navLastButton: HTMLButtonElement;
  hintToastElement: HTMLElement;
  hintToastTextElement: HTMLElement;
  hintToastCloseButton: HTMLButtonElement;
  statusElement: HTMLElement;
  blackCapturesElement: HTMLElement;
  whiteCapturesElement: HTMLElement;
  movesListElement: HTMLElement;
}

export class GoGame {
  private ui: GoUiElements;
  private rules: GoRules;
  private renderer: GoBoardRenderer;
  private apiClient: GoApiClient;
  private sessionApi: GoSessionApiClient;
  private historyModal: GoHistoryModal;
  private hintAdvisor: GoHintAdvisor = new GoHintAdvisor();
  private boardSize: BoardSize = 9;
  private level: number = 3;
  private komi: number = 6.5;
  private playerColor: StoneColor = 'black';
  private twoPlayers: boolean = false;
  private hoverPoint: GoPoint | null = null;
  private hintPoint: GoPoint | null = null;
  private hintsRemaining: number = 3;
  private readonly maxHints: number = 3;
  private isHintLoading: boolean = false;
  private hintHideTimer: number | null = null;
  private isThinking: boolean = false;
  private isFinished: boolean = false;
  private isPaused: boolean = false;
  private bannerText: string | null = null;
  private sessionId: number = 0;
  private turnStartMs: number = 0;
  private replayMoves: SavedGoMove[] | null = null;
  private replayPly: number = 0;
  private replayBanner: string | null = null;
  private abortController: AbortController | null = null;
  private rafId: number | null = null;
  private onMatchFinished?: (score: number, level: number, movesCount: number) => void;
  private onNewMatchCallback?: () => void;

  constructor(
    ui: GoUiElements,
    onMatchFinished?: (score: number, level: number, movesCount: number) => void,
    onNewMatch?: () => void
  ) {
    this.ui = ui;
    this.onMatchFinished = onMatchFinished;
    this.onNewMatchCallback = onNewMatch;
    this.rules = new GoRules(this.boardSize);
    this.renderer = new GoBoardRenderer(ui.canvas);
    const api = new ApiClient();
    this.apiClient = new GoApiClient(api);
    this.sessionApi = new GoSessionApiClient(api);
    this.historyModal = new GoHistoryModal(ui.rootElement, this.sessionApi, detail =>
      this.loadReplaySession(detail)
    );
    this.bindEvents();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public destroy(): void {
    this.abortController?.abort();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public startNewMatch(): void {
    this.abortController?.abort();
    this.abortController = new AbortController();
    this.historyModal.close();
    this.clearHint();
    this.hintsRemaining = this.maxHints;
    this.isHintLoading = false;
    this.replayMoves = null;
    this.replayPly = 0;
    this.replayBanner = null;
    this.sessionId = 0;
    this.turnStartMs = performance.now();
    this.rules.reset(this.boardSize);
    this.hoverPoint = null;
    this.isThinking = false;
    this.isFinished = false;
    this.bannerText = null;
    this.onNewMatchCallback?.();
    this.syncUi();
    this.startRenderLoop();
    void this.sessionApi
      .startSession({
        board_size: this.boardSize,
        level: this.level,
        komi: this.komi,
        player_color: this.playerColor,
        two_players: this.twoPlayers
      })
      .then(id => {
        if (!this.replayMoves && !this.isFinished) {
          this.sessionId = id;
        }
      });
    if (!this.twoPlayers && this.playerColor === 'white') {
      void this.triggerBotMove();
    } else {
      this.setStatus(this.twoPlayers ? 'Вдвоём • Ход чёрных' : 'Ваш ход (Чёрные)');
    }
  }

  private bindEvents(): void {
    this.ui.sizeSelect.addEventListener('change', () => {
      const parsed = parseInt(this.ui.sizeSelect.value, 10);
      if (parsed === 9 || parsed === 13 || parsed === 19) {
        this.boardSize = parsed;
        this.startNewMatch();
      }
    });
    this.ui.levelSelect.addEventListener('change', () => {
      const parsed = parseInt(this.ui.levelSelect.value, 10);
      if (parsed === 0) {
        this.twoPlayers = true;
      } else if (!Number.isNaN(parsed)) {
        this.twoPlayers = false;
        this.level = parsed;
      }
      this.startNewMatch();
    });
    this.ui.colorButton.addEventListener('click', () => {
      this.playerColor = this.playerColor === 'black' ? 'white' : 'black';
      this.startNewMatch();
    });
    this.ui.passButton.addEventListener('click', () => this.handlePass());
    this.ui.hintButton.addEventListener('click', () => void this.requestHint());
    this.ui.hintToastCloseButton.addEventListener('click', () => this.clearHint());
    this.ui.resignButton.addEventListener('click', () => this.handleResign());
    this.ui.historyButton.addEventListener('click', () => void this.historyModal.open());
    this.ui.newGameButton.addEventListener('click', () => this.startNewMatch());
    this.ui.navFirstButton.addEventListener('click', () => this.seekReplay(0));
    this.ui.navPrevButton.addEventListener('click', () => this.seekReplay(this.replayPly - 1));
    this.ui.navNextButton.addEventListener('click', () => this.seekReplay(this.replayPly + 1));
    this.ui.navLastButton.addEventListener('click', () =>
      this.seekReplay(this.replayMoves ? this.replayMoves.length : 0)
    );
    this.ui.canvas.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.canPlayerAct()) {
        this.hoverPoint = null;
        return;
      }
      this.hoverPoint = this.renderer.getPointFromClient(
        e.clientX,
        e.clientY,
        this.boardSize
      );
    });
    this.ui.canvas.addEventListener('pointerleave', () => {
      this.hoverPoint = null;
    });
    this.ui.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!this.canPlayerAct()) {
        return;
      }
      const pt = this.renderer.getPointFromClient(e.clientX, e.clientY, this.boardSize);
      if (!pt) {
        return;
      }
      const res = this.rules.playAt(pt.x, pt.y);
      if (!res.ok) {
        if (res.reason) {
          this.setStatus(res.reason);
        }
        return;
      }
      this.clearHint();
      this.logLatestMove();
      this.hoverPoint = null;
      this.syncUi();
      if (this.twoPlayers) {
        const nextLabel = this.rules.getTurn() === 'black' ? 'чёрных' : 'белых';
        this.setStatus(`Вдвоём • Ход ${nextLabel}`);
      } else {
        void this.triggerBotMove();
      }
    });
  }

  private canPlayerAct(): boolean {
    if (
      this.isPaused ||
      this.isThinking ||
      this.isHintLoading ||
      this.isFinished ||
      this.replayMoves !== null
    ) {
      return false;
    }
    return this.twoPlayers || this.rules.getTurn() === this.playerColor;
  }

  private async requestHint(): Promise<void> {
    if (!this.canPlayerAct()) {
      return;
    }
    if (this.hintsRemaining <= 0) {
      this.showHintToast('Лимит подсказок на эту партию исчерпан (0/3).');
      this.syncUi();
      return;
    }
    const prevStatus = this.ui.statusElement.textContent ?? '';
    this.isHintLoading = true;
    this.setStatus('GNU Go анализирует позицию...');
    this.syncUi();
    const response = await this.apiClient.requestBotMove(
      this.boardSize,
      10,
      this.komi,
      this.rules.getTurn(),
      this.rules.getHistory(),
      this.abortController?.signal
    );
    this.isHintLoading = false;
    if (this.isFinished || this.replayMoves !== null) {
      this.syncUi();
      return;
    }
    this.setStatus(prevStatus);
    if (!response.ok || !response.move) {
      this.syncUi();
      return;
    }
    this.hintsRemaining = Math.max(0, this.hintsRemaining - 1);
    const advice = this.hintAdvisor.buildAdvice(this.rules, response.move);
    this.hintPoint = advice.point;
    this.showHintToast(`${advice.text} (осталось подсказок: ${this.hintsRemaining})`);
    this.syncUi();
  }

  private showHintToast(text: string): void {
    this.ui.hintToastTextElement.textContent = text;
    this.ui.hintToastElement.classList.remove('hidden');
  }

  private clearHint(): void {
    this.hintPoint = null;
    this.ui.hintToastElement.classList.add('hidden');
  }

  private handlePass(): void {
    if (!this.canPlayerAct()) {
      return;
    }
    this.clearHint();
    this.rules.playPass();
    this.logLatestMove();
    this.hoverPoint = null;
    this.syncUi();
    if (this.rules.isDoublePass()) {
      void this.finishByDoublePass();
      return;
    }
    if (this.twoPlayers) {
      const nextLabel = this.rules.getTurn() === 'black' ? 'чёрных' : 'белых';
      this.setStatus(`Пас • Ход ${nextLabel}`);
    } else {
      void this.triggerBotMove();
    }
  }

  private handleResign(): void {
    if (this.isFinished || this.replayMoves !== null || this.rules.getHistory().length === 0) {
      return;
    }
    this.abortController?.abort();
    this.clearHint();
    this.isThinking = false;
    this.isHintLoading = false;
    this.isFinished = true;
    const loser = this.twoPlayers ? this.rules.getTurn() : this.playerColor;
    const winner = loser === 'black' ? 'white' : 'black';
    const winnerText = loser === 'black' ? 'Белые победили (сдача)' : 'Чёрные победили (сдача)';
    this.bannerText = winnerText;
    this.setStatus(winnerText);
    this.syncUi();
    this.completeSessionRecord('resign', winner, 'Сдача');
    const movesCount = Math.ceil(this.rules.getHistory().length / 2);
    this.onMatchFinished?.(10, this.twoPlayers ? 1 : this.level, movesCount);
  }

  private async triggerBotMove(): Promise<void> {
    if (this.isFinished) {
      return;
    }
    const botColor: StoneColor = this.playerColor === 'black' ? 'white' : 'black';
    this.isThinking = true;
    this.setStatus('GNU Go думает...');
    this.syncUi();
    const response = await this.apiClient.requestBotMove(
      this.boardSize,
      this.level,
      this.komi,
      botColor,
      this.rules.getHistory(),
      this.abortController?.signal
    );
    this.isThinking = false;
    if (this.isFinished || this.replayMoves !== null) {
      return;
    }
    if (!response.ok || !response.move) {
      this.setStatus(`Ошибка: ${response.error ?? 'нет ответа'}`);
      this.syncUi();
      return;
    }
    const applied = this.rules.playVertex(response.move);
    if (!applied.ok) {
      this.setStatus(applied.reason ?? 'Некорректный ход движка');
      this.syncUi();
      return;
    }
    if (applied.isResign) {
      this.isFinished = true;
      this.bannerText = 'Победа! GNU Go сдался';
      this.setStatus(this.bannerText);
      this.syncUi();
      this.completeSessionRecord('resign', this.playerColor, 'GNU Go сдался');
      this.submitWinStats(20);
      return;
    }
    this.logLatestMove();
    this.syncUi();
    if (this.rules.isDoublePass()) {
      await this.finishByDoublePass();
      return;
    }
    const passTag = applied.isPass ? 'GNU Go спасовал • ' : '';
    const colorName = this.playerColor === 'black' ? 'Чёрные' : 'Белые';
    this.setStatus(`${passTag}Ваш ход (${colorName})`);
  }

  private async finishByDoublePass(): Promise<void> {
    this.isThinking = true;
    this.isFinished = true;
    this.setStatus('Два паса • Подсчёт территории...');
    this.syncUi();
    const scoreRes = await this.apiClient.requestFinalScore(
      this.boardSize,
      this.komi,
      this.rules.getHistory(),
      this.abortController?.signal
    );
    this.isThinking = false;
    if (!scoreRes.ok || !scoreRes.scoreText) {
      this.bannerText = 'Партия завершена (два паса)';
      this.setStatus(this.bannerText);
      this.syncUi();
      this.completeSessionRecord('finished', 'draw', '');
      return;
    }
    const winner = scoreRes.winner ?? 'draw';
    const winnerLabel =
      winner === 'black'
        ? `Чёрные +${scoreRes.margin ?? 0}`
        : winner === 'white'
          ? `Белые +${scoreRes.margin ?? 0}`
          : 'Ничья (Дзиго)';
    this.bannerText = `Счёт: ${winnerLabel}`;
    this.setStatus(`Итог: ${winnerLabel}`);
    this.syncUi();
    this.completeSessionRecord('finished', winner, scoreRes.scoreText);
    const playerWon = !this.twoPlayers && winner === this.playerColor;
    const isDraw = winner === 'draw';
    if (playerWon) {
      this.submitWinStats(Math.round(scoreRes.margin ?? 10));
    } else {
      const movesCount = Math.ceil(this.rules.getHistory().length / 2);
      const pts = isDraw ? 30 * this.level : 10;
      this.onMatchFinished?.(pts, this.twoPlayers ? 1 : this.level, movesCount);
    }
  }

  private logLatestMove(): void {
    const history = this.rules.getHistory();
    if (history.length === 0 || this.sessionId <= 0) {
      this.turnStartMs = performance.now();
      return;
    }
    const now = performance.now();
    const thinkMs = this.turnStartMs > 0 ? Math.round(now - this.turnStartMs) : 0;
    this.turnStartMs = now;
    const latest = history[history.length - 1];
    const captures = this.rules.getCaptures();
    void this.sessionApi.logMove({
      session_id: this.sessionId,
      move_number: history.length,
      color: latest.color,
      vertex: latest.vertex,
      captured_count: latest.capturedCount,
      think_ms: thinkMs,
      black_captures: captures.black,
      white_captures: captures.white
    });
  }

  private completeSessionRecord(status: string, winner: string, scoreText: string): void {
    if (this.sessionId <= 0) {
      return;
    }
    const sid = this.sessionId;
    this.sessionId = 0;
    const captures = this.rules.getCaptures();
    void this.sessionApi.finishSession({
      session_id: sid,
      status,
      winner,
      score_text: scoreText,
      black_captures: captures.black,
      white_captures: captures.white
    });
  }

  private loadReplaySession(detail: GoSessionDetail): void {
    this.abortController?.abort();
    this.clearHint();
    const validSize =
      detail.board_size === 13 || detail.board_size === 19 ? detail.board_size : 9;
    this.boardSize = validSize;
    this.ui.sizeSelect.value = validSize.toString();
    this.twoPlayers = detail.two_players;
    this.level = detail.level;
    this.ui.levelSelect.value = detail.two_players ? '0' : detail.level.toString();
    this.playerColor = detail.player_color === 'white' ? 'white' : 'black';
    this.sessionId = 0;
    this.isThinking = false;
    this.isHintLoading = false;
    this.isFinished = true;
    this.hoverPoint = null;
    this.replayMoves = detail.moves;
    this.replayBanner = detail.score_text
      ? `Итог: ${detail.score_text}`
      : detail.winner === 'black'
        ? 'Победа чёрных'
        : detail.winner === 'white'
          ? 'Победа белых'
          : 'Партия завершена';
    this.seekReplay(detail.moves.length);
  }

  private seekReplay(targetPly: number): void {
    if (!this.replayMoves) {
      return;
    }
    const clamped = Math.max(0, Math.min(this.replayMoves.length, targetPly));
    this.replayPly = clamped;
    this.rules.reset(this.boardSize);
    for (let i = 0; i < clamped; i++) {
      this.rules.playVertex(this.replayMoves[i].vertex);
    }
    this.bannerText = clamped === this.replayMoves.length ? this.replayBanner : null;
    this.setStatus(`Повтор: ход ${clamped}/${this.replayMoves.length}`);
    this.syncUi();
  }

  private submitWinStats(marginBonus: number): void {
    const movesCount = Math.ceil(this.rules.getHistory().length / 2);
    const sizeBonus = this.boardSize === 19 ? 150 : this.boardSize === 13 ? 80 : 40;
    const score = this.level * 50 + sizeBonus + Math.max(0, marginBonus);
    this.onMatchFinished?.(score, this.level, movesCount);
  }

  private setStatus(text: string): void {
    this.ui.statusElement.textContent = text;
  }

  private syncUi(): void {
    const captures = this.rules.getCaptures();
    this.ui.blackCapturesElement.textContent = captures.black.toString();
    this.ui.whiteCapturesElement.textContent = captures.white.toString();
    this.ui.colorButton.textContent =
      this.playerColor === 'black' ? '⚫ Чёрные' : '⚪ Белые';
    const isReplay = this.replayMoves !== null;
    this.ui.colorButton.disabled =
      this.twoPlayers || this.isThinking || this.isHintLoading || isReplay;
    const canAct = this.canPlayerAct();
    this.ui.passButton.disabled = !canAct;
    this.ui.hintButton.textContent = `💡 ${this.hintsRemaining}/${this.maxHints}`;
    this.ui.hintButton.disabled = !canAct || this.hintsRemaining <= 0;
    this.ui.resignButton.disabled =
      this.isFinished || isReplay || this.rules.getHistory().length === 0;
    const totalReplay = this.replayMoves ? this.replayMoves.length : 0;
    this.ui.navFirstButton.disabled = !isReplay || this.replayPly <= 0;
    this.ui.navPrevButton.disabled = !isReplay || this.replayPly <= 0;
    this.ui.navNextButton.disabled = !isReplay || this.replayPly >= totalReplay;
    this.ui.navLastButton.disabled = !isReplay || this.replayPly >= totalReplay;
    this.renderMovesList();
  }

  private renderMovesList(): void {
    const container = this.ui.movesListElement;
    container.innerHTML = '';
    const isReplay = this.replayMoves !== null;
    const displayMoves = isReplay ? this.replayMoves! : this.rules.getHistory();
    if (displayMoves.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'go-moves-empty';
      empty.textContent = 'Нажмите на пересечение линий, чтобы поставить камень...';
      container.appendChild(empty);
      return;
    }
    const activeIndex = isReplay ? this.replayPly - 1 : displayMoves.length - 1;
    displayMoves.forEach((move, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      const isActive = idx === activeIndex;
      chip.className = `go-move-chip go-move-chip--${move.color}${isActive ? ' active' : ''}`;
      const prefix = move.color === 'black' ? '●' : '○';
      const capCount = 'captured_count' in move ? move.captured_count : move.capturedCount;
      const capTag = capCount > 0 ? ` (+${capCount})` : '';
      chip.textContent = `${idx + 1}. ${prefix} ${move.vertex}${capTag}`;
      if (isReplay) {
        chip.addEventListener('click', () => this.seekReplay(idx + 1));
      }
      container.appendChild(chip);
    });
    const activeEl = container.querySelector<HTMLElement>('.go-move-chip.active');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }

  private startRenderLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const tick = (now: number): void => {
      this.renderer.render(
        this.rules,
        this.hoverPoint,
        this.canPlayerAct(),
        this.bannerText,
        this.hintPoint,
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
