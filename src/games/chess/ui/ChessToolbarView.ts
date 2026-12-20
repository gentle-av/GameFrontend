import {
  CHESS_LEVELS,
  getChessLevelInfo,
  MAX_CHESS_LEVEL,
  TWO_PLAYERS_LEVEL
} from '../core/ChessLevels.js';
import { PieceColor } from '../core/Types.js';

export interface ChessToolbarElements {
  levelSelect: HTMLSelectElement;
  pvpSwitchButton: HTMLButtonElement;
  twoPlayersButton: HTMLButtonElement;
  colorButton: HTMLButtonElement;
  analysisButton: HTMLButtonElement;
  engineAnalysisButton: HTMLButtonElement;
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
  onPvpSwitch: () => void;
  onTwoPlayersToggle: () => void;
  onColorToggle: () => void;
  onNewGame: () => void;
  onAnalysisToggle: () => void;
  onEngineAnalysisToggle: () => void;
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

  constructor(elements: ChessToolbarElements, handlers: ChessToolbarHandlers) {
    this.elements = elements;
    this.elements.levelSelect.addEventListener('change', () => {
      const val = parseInt(this.elements.levelSelect.value, 10);
      if (!Number.isNaN(val)) {
        handlers.onLevelChange(val);
      }
    });
    this.elements.pvpSwitchButton.addEventListener('click', () => handlers.onPvpSwitch());
    this.elements.twoPlayersButton.addEventListener('click', () => handlers.onTwoPlayersToggle());
    this.elements.colorButton.addEventListener('click', () => handlers.onColorToggle());
    this.elements.newGameButton.addEventListener('click', () => handlers.onNewGame());
    this.elements.analysisButton.addEventListener('click', () => handlers.onAnalysisToggle());
    this.elements.engineAnalysisButton.addEventListener('click', () => handlers.onEngineAnalysisToggle());
    this.elements.hintButton.addEventListener('click', () => handlers.onHintRequest());
    this.elements.resignButton.addEventListener('click', () => handlers.onResign());
    this.elements.historyButton.addEventListener('click', () => handlers.onHistoryOpen());
    this.elements.navFirstButton.addEventListener('click', () => handlers.onNavFirst());
    this.elements.navPrevButton.addEventListener('click', () => handlers.onNavPrev());
    this.elements.navNextButton.addEventListener('click', () => handlers.onNavNext());
    this.elements.navLastButton.addEventListener('click', () => handlers.onNavLast());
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
    const twoPlayersOpt = document.createElement('option');
    twoPlayersOpt.value = TWO_PLAYERS_LEVEL.toString();
    twoPlayersOpt.textContent = '👥 Вдвоём (2 игрока)';
    select.appendChild(twoPlayersOpt);
    CHESS_LEVELS.forEach((info) => {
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
    this.elements.bestLevelElement.textContent = `${unlockedLevel}/${MAX_CHESS_LEVEL}`;
  }

  public updateLevelInfo(selectedLevel: number): void {
    const isTwo = selectedLevel === TWO_PLAYERS_LEVEL;
    this.elements.twoPlayersButton.classList.toggle('active', isTwo);
    if (isTwo) {
      this.elements.eloElement.textContent = 'Вдвоём (локально)';
      return;
    }
    const info = getChessLevelInfo(selectedLevel);
    this.elements.eloElement.textContent = `${info.elo} (${info.engineLabel})`;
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
    isPvpMode: boolean;
    isTwoPlayers: boolean;
    isAnalysisMode: boolean;
    isEngineAnalysisEnabled: boolean;
    isReplayMode: boolean;
    isThinking: boolean;
    isFinished: boolean;
    hasMoves: boolean;
    atStart: boolean;
    atEnd: boolean;
  }): void {
    this.elements.twoPlayersButton.classList.toggle('active', state.isTwoPlayers && !state.isPvpMode);
    this.elements.twoPlayersButton.disabled = state.isPvpMode;
    this.elements.levelSelect.disabled = state.isPvpMode;
    this.elements.newGameButton.disabled = state.isPvpMode;
    this.elements.analysisButton.classList.toggle('active', state.isAnalysisMode);
    this.elements.analysisButton.disabled = state.isPvpMode;
    this.elements.engineAnalysisButton.classList.toggle('active', state.isEngineAnalysisEnabled);
    this.elements.engineAnalysisButton.disabled =
      state.isPvpMode ||
      state.isThinking ||
      (!state.hasMoves && !state.isReplayMode && !state.isAnalysisMode);
    this.elements.hintButton.disabled =
      state.isPvpMode || state.isThinking || state.isFinished || state.isReplayMode;
    this.elements.resignButton.disabled =
      state.isFinished || state.isReplayMode || state.isAnalysisMode || !state.hasMoves;
    this.elements.navFirstButton.disabled = state.atStart;
    this.elements.navPrevButton.disabled = state.atStart;
    this.elements.navNextButton.disabled = state.atEnd;
    this.elements.navLastButton.disabled = state.atEnd;
  }
}
