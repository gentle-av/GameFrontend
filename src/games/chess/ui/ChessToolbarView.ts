import {
  CHESS_LEVELS,
  getChessLevelInfo,
  MAX_CHESS_LEVEL,
  PUZZLE_TRAINING_LEVEL,
  PVP_ONLINE_LEVEL,
  TWO_PLAYERS_LEVEL
} from '../core/ChessLevels.js';
import {
  ChessPuzzleSummary,
  PieceColor,
  PuzzlePhase,
  UserChessRatings
} from '../core/Types.js';

export interface ChessToolbarElements {
  levelSelect: HTMLSelectElement;
  puzzleToggleButton: HTMLButtonElement;
  puzzlePhaseSelect: HTMLSelectElement;
  puzzleGenerateButton: HTMLButtonElement;
  puzzleNextButton: HTMLButtonElement;
  pvpSwitchButton: HTMLButtonElement;
  twoPlayersButton: HTMLButtonElement;
  colorButton: HTMLButtonElement;
  analysisButton: HTMLButtonElement;
  engineAnalysisButton: HTMLButtonElement;
  undoButton: HTMLButtonElement;
  hintButton: HTMLButtonElement;
  resignButton: HTMLButtonElement;
  historyButton: HTMLButtonElement;
  newGameButton: HTMLButtonElement;
  eloElement: HTMLElement;
  statusElement: HTMLElement;
  scoreElement: HTMLElement;
  bestLevelElement: HTMLElement;
  navFirstButton: HTMLButtonElement;
  navPrevButton: HTMLButtonElement;
  navNextButton: HTMLButtonElement;
  navLastButton: HTMLButtonElement;
}

export interface ChessToolbarHandlers {
  onLevelChange: (level: number) => void;
  onPuzzleToggle: () => void;
  onPuzzlePhaseChange: (phase: PuzzlePhase) => void;
  onPuzzleGenerate: () => void;
  onPuzzleNext: () => void;
  onPvpSwitch: () => void;
  onTwoPlayersToggle: () => void;
  onColorToggle: () => void;
  onNewGame: () => void;
  onAnalysisToggle: () => void;
  onEngineAnalysisToggle: () => void;
  onUndoMove: () => void;
  onHintRequest: () => void;
  onResign: () => void;
  onHistoryOpen: () => void;
  onNavFirst: () => void;
  onNavPrev: () => void;
  onNavNext: () => void;
  onNavLast: () => void;
}

export class ChessToolbarView {
  private elements: ChessToolbarElements;
  private ratings: UserChessRatings = { bot_elo: 800, pvp_elo: 800, puzzle_elo: 800 };
  private lastSelectedLevel: number = 1;

  constructor(elements: ChessToolbarElements, handlers: ChessToolbarHandlers) {
    this.elements = elements;
    this.initPuzzlePhaseOptions();
    this.elements.levelSelect.addEventListener('change', () => {
      const val = parseInt(this.elements.levelSelect.value, 10);
      if (!Number.isNaN(val)) {
        handlers.onLevelChange(val);
      }
    });
    this.elements.puzzleToggleButton.addEventListener('click', () => handlers.onPuzzleToggle());
    this.elements.puzzlePhaseSelect.addEventListener('change', () => {
      handlers.onPuzzlePhaseChange(this.elements.puzzlePhaseSelect.value as PuzzlePhase);
    });
    this.elements.puzzleGenerateButton.addEventListener('click', () =>
      handlers.onPuzzleGenerate()
    );
    this.elements.puzzleNextButton.addEventListener('click', () => handlers.onPuzzleNext());
    this.elements.pvpSwitchButton.addEventListener('click', () => handlers.onPvpSwitch());
    this.elements.twoPlayersButton.addEventListener('click', () => handlers.onTwoPlayersToggle());
    this.elements.colorButton.addEventListener('click', () => handlers.onColorToggle());
    this.elements.newGameButton.addEventListener('click', () => handlers.onNewGame());
    this.elements.analysisButton.addEventListener('click', () => handlers.onAnalysisToggle());
    this.elements.engineAnalysisButton.addEventListener('click', () =>
      handlers.onEngineAnalysisToggle()
    );
    this.elements.undoButton.addEventListener('click', () => handlers.onUndoMove());
    this.elements.hintButton.addEventListener('click', () => handlers.onHintRequest());
    this.elements.resignButton.addEventListener('click', () => handlers.onResign());
    this.elements.historyButton.addEventListener('click', () => handlers.onHistoryOpen());
    this.elements.navFirstButton.addEventListener('click', () => handlers.onNavFirst());
    this.elements.navPrevButton.addEventListener('click', () => handlers.onNavPrev());
    this.elements.navNextButton.addEventListener('click', () => handlers.onNavNext());
    this.elements.navLastButton.addEventListener('click', () => handlers.onNavLast());
  }

  private initPuzzlePhaseOptions(): void {
    const select = this.elements.puzzlePhaseSelect;
    select.innerHTML = '';
    const options: { value: PuzzlePhase; label: string }[] = [
      { value: 'ALL', label: '🧩 Все стадии' },
      { value: 'OPENING', label: '📖 Дебют (лучший ход)' },
      { value: 'MIDDLEGAME', label: '⚔ Миттельшпиль (тактика)' },
      { value: 'ENDGAME', label: '♔ Эндшпиль (расчёт)' }
    ];
    options.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      select.appendChild(opt);
    });
  }

  public setRatings(ratings: UserChessRatings, delta?: number): void {
    this.ratings = ratings;
    this.updateLevelInfo(this.lastSelectedLevel, delta);
  }

  public updatePuzzleSummary(summary: ChessPuzzleSummary, phase: PuzzlePhase): void {
    this.elements.puzzlePhaseSelect.value = phase;
    const opts = this.elements.puzzlePhaseSelect.options;
    if (opts.length >= 4) {
      opts[0].textContent = `🧩 Все (${summary.total})`;
      opts[1].textContent = `📖 Дебют (${summary.opening})`;
      opts[2].textContent = `⚔ Миттельшпиль (${summary.middlegame})`;
      opts[3].textContent = `♔ Эндшпиль (${summary.endgame})`;
    }
    this.elements.bestLevelElement.textContent = `Решено: ${summary.solved}/${summary.total}`;
  }

  public updatePvpSwitch(
    isPvpMode: boolean,
    activeMatchCount: number,
    isMyTurn: boolean,
    otherReadyOpponent?: string
  ): void {
    const btn = this.elements.pvpSwitchButton;
    if (!isPvpMode && activeMatchCount === 0) {
      btn.classList.add('hidden');
      return;
    }
    btn.classList.remove('hidden');
    btn.classList.toggle('active', isPvpMode && !otherReadyOpponent);
    const iconEl = btn.querySelector<HTMLElement>('.chess-btn-icon');
    const labelEl = btn.querySelector<HTMLElement>('.chess-btn-label');
    const icon = isPvpMode && !otherReadyOpponent ? '🤖' : '♟';
    const label = isPvpMode
      ? otherReadyOpponent
        ? `Ход: ${otherReadyOpponent}`
        : 'К боту'
      : isMyTurn
        ? `Ваш ход (${activeMatchCount})`
        : `К игроку (${activeMatchCount})`;
    if (iconEl && labelEl) {
      iconEl.textContent = icon;
      labelEl.textContent = label;
    } else {
      btn.textContent = `${icon} ${label}`;
    }
    btn.title = isPvpMode
      ? otherReadyOpponent
        ? `Переключиться на партию с ${otherReadyOpponent}`
        : 'Вернуться к партии с компьютером (без отмены)'
      : 'Перейти к онлайн-партии с игроком';
  }

  public renderLevels(unlockedLevel: number, selectedLevel: number): void {
    const select = this.elements.levelSelect;
    select.innerHTML = '';
    const puzzleOpt = document.createElement('option');
    puzzleOpt.value = PUZZLE_TRAINING_LEVEL.toString();
    puzzleOpt.textContent = '🧩 Задачи из партий';
    select.appendChild(puzzleOpt);
    const twoPlayersOpt = document.createElement('option');
    twoPlayersOpt.value = TWO_PLAYERS_LEVEL.toString();
    twoPlayersOpt.textContent = '👥 Вдвоём (2 игрока)';
    select.appendChild(twoPlayersOpt);
    CHESS_LEVELS.forEach(info => {
      const opt = document.createElement('option');
      opt.value = info.level.toString();
      const locked = info.level > unlockedLevel;
      const cleanTitle = info.title.toLowerCase() === 'уровень' ? '' : `${info.title}`;
      const label = `${cleanTitle} (${info.elo})`;
      opt.textContent = locked ? `🔒 ${label}` : label;
      opt.disabled = locked;
      select.appendChild(opt);
    });
    select.value = selectedLevel.toString();
    if (selectedLevel !== PUZZLE_TRAINING_LEVEL) {
      this.elements.bestLevelElement.textContent = `${unlockedLevel}/${MAX_CHESS_LEVEL}`;
    }
  }

  public updateLevelInfo(selectedLevel: number, delta?: number): void {
    this.lastSelectedLevel = selectedLevel;
    const isPuzzle = selectedLevel === PUZZLE_TRAINING_LEVEL;
    const isPvp = selectedLevel === PVP_ONLINE_LEVEL;
    const isTwo = selectedLevel === TWO_PLAYERS_LEVEL;
    this.elements.puzzleToggleButton.classList.toggle('active', isPuzzle);
    this.elements.twoPlayersButton.classList.toggle('active', isTwo);
    const deltaTag =
      delta !== undefined && delta !== 0 ? (delta > 0 ? ` (+${delta})` : ` (${delta})`) : '';
    if (isPuzzle) {
      this.elements.eloElement.textContent = `Задачи: ${this.ratings.puzzle_elo}${deltaTag}`;
      return;
    }
    if (isPvp) {
      this.elements.eloElement.textContent = `PvP: ${this.ratings.pvp_elo}${deltaTag}`;
      return;
    }
    if (isTwo) {
      this.elements.eloElement.textContent = 'Вдвоём (локально)';
      return;
    }
    const info = getChessLevelInfo(selectedLevel);
    this.elements.eloElement.textContent = `Вы: ${this.ratings.bot_elo}${deltaTag} • Бот ${info.elo}`;
  }

  public updateColor(playerColor: PieceColor, isTwoPlayers: boolean = false): void {
    const isWhite = playerColor === 'w';
    const text = isTwoPlayers
      ? isWhite
        ? 'Низ: Белые'
        : 'Низ: Чёрные'
      : isWhite
        ? 'Цвет: Белые'
        : 'Цвет: Чёрные';
    const icon = isWhite ? '♔' : '♚';
    const iconEl = this.elements.colorButton.querySelector<HTMLElement>('.chess-btn-icon');
    const labelEl = this.elements.colorButton.querySelector<HTMLElement>('.chess-btn-label');
    if (iconEl && labelEl) {
      iconEl.textContent = icon;
      labelEl.textContent = text;
    } else {
      this.elements.colorButton.textContent = `${icon} ${text}`;
    }
    this.elements.colorButton.title = isTwoPlayers ? 'Перевернуть доску' : text;
    this.elements.colorButton.setAttribute('aria-label', text);
  }

  public updateMoveScore(score: number, delta: number | null): void {
    if (delta === null || delta === 0) {
      this.elements.scoreElement.textContent = `${score}`;
      return;
    }
    const sign = delta > 0 ? `+${delta}` : `${delta}`;
    this.elements.scoreElement.textContent = `${score} (${sign})`;
  }

  public setStatus(text: string): void {
    this.elements.statusElement.textContent = text;
  }

  public getStatus(): string {
    return this.elements.statusElement.textContent ?? '';
  }

  public updateControlsState(state: {
    isPuzzleMode: boolean;
    isPuzzleLoading: boolean;
    isPuzzleCompleted: boolean;
    hasActivePuzzle: boolean;
    isPvpMode: boolean;
    isTwoPlayers: boolean;
    isAnalysisMode: boolean;
    isEngineAnalysisEnabled: boolean;
    isReplayMode: boolean;
    isThinking: boolean;
    isFinished: boolean;
    hasMoves: boolean;
    canUndo: boolean;
    atStart: boolean;
    atEnd: boolean;
    hintsRemaining: number;
    maxHints: number;
    undosRemaining: number;
    maxUndos: number;
  }): void {
    this.elements.puzzleToggleButton.classList.toggle('active', state.isPuzzleMode);
    this.elements.puzzleToggleButton.disabled = state.isPvpMode || state.isPuzzleLoading;
    this.elements.puzzlePhaseSelect.classList.toggle('hidden', !state.isPuzzleMode);
    this.elements.puzzlePhaseSelect.disabled = state.isPuzzleLoading;
    this.elements.puzzleGenerateButton.classList.toggle('hidden', !state.isPuzzleMode);
    this.elements.puzzleGenerateButton.disabled = state.isPuzzleLoading;
    this.elements.puzzleNextButton.classList.toggle('hidden', !state.isPuzzleMode);
    this.elements.puzzleNextButton.disabled = state.isPuzzleLoading;
    this.elements.twoPlayersButton.classList.toggle(
      'active',
      state.isTwoPlayers && !state.isPvpMode && !state.isPuzzleMode
    );
    this.elements.twoPlayersButton.disabled = state.isPvpMode || state.isPuzzleMode;
    this.elements.levelSelect.disabled = state.isPvpMode || state.isPuzzleLoading;
    this.elements.newGameButton.disabled = state.isPvpMode || state.isPuzzleMode;
    this.elements.colorButton.disabled = state.isPvpMode || state.isPuzzleMode;
    this.elements.analysisButton.classList.toggle('active', state.isAnalysisMode);
    this.elements.analysisButton.disabled = state.isPvpMode || state.isPuzzleMode;
    this.elements.engineAnalysisButton.classList.toggle('hidden', !state.isReplayMode);
    this.elements.engineAnalysisButton.classList.toggle(
      'active',
      state.isReplayMode && state.isEngineAnalysisEnabled
    );
    this.elements.engineAnalysisButton.disabled = !state.isReplayMode || state.isThinking;
    const undoLabelEl = this.elements.undoButton.querySelector<HTMLElement>('.chess-btn-label');
    if (undoLabelEl) {
      undoLabelEl.textContent = state.isPuzzleMode
        ? 'Отмена'
        : `Отмена (${state.undosRemaining}/${state.maxUndos})`;
    }
    this.elements.undoButton.title = state.isPuzzleMode
      ? 'Отменить последний ход'
      : `Отменить последний ход (осталось ${state.undosRemaining} из ${state.maxUndos})`;
    this.elements.undoButton.disabled =
      state.isPuzzleMode ||
      state.isPvpMode ||
      state.isFinished ||
      state.isReplayMode ||
      state.isAnalysisMode ||
      !state.canUndo;
    const hintLabelEl = this.elements.hintButton.querySelector<HTMLElement>('.chess-btn-label');
    if (hintLabelEl) {
      hintLabelEl.textContent = state.isPuzzleMode
        ? 'Подсказка'
        : `Подсказка (${state.hintsRemaining}/${state.maxHints})`;
    }
    this.elements.hintButton.title = state.isPuzzleMode
      ? 'Показать тактическую подсказку'
      : `Тактическая подсказка (осталось ${state.hintsRemaining} из ${state.maxHints})`;
    this.elements.hintButton.disabled =
      state.isPvpMode ||
      state.isThinking ||
      state.isFinished ||
      state.isReplayMode ||
      (!state.isPuzzleMode && state.hintsRemaining <= 0) ||
      (state.isPuzzleMode && (!state.hasActivePuzzle || state.isPuzzleCompleted));
    this.elements.resignButton.disabled =
      state.isPuzzleMode ||
      state.isFinished ||
      state.isReplayMode ||
      state.isAnalysisMode ||
      !state.hasMoves;
    this.elements.navFirstButton.disabled = state.atStart;
    this.elements.navPrevButton.disabled = state.atStart;
    this.elements.navNextButton.disabled = state.atEnd;
    this.elements.navLastButton.disabled = state.atEnd;
  }
}
