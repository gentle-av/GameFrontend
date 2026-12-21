import { GameModule, GameRuntimeContext } from '../../portal/core/GameModule.js';
import { GameHelpModal, HelpEntry } from '../../portal/ui/GameHelpModal.js';
import { ChessGame } from './ChessGame.js';
import { MAX_CHESS_LEVEL } from './core/ChessLevels.js';
import { CHESS_PALETTES } from './core/ChessTheme.js';
import { PromotionPiece } from './core/Types.js';
import { ChessPieceRenderer } from './renderers/ChessPieceRenderer.js';

export class ChessModule implements GameModule {
  public readonly id = 'chess';
  public readonly title = 'Шахматы';
  public readonly description = '';
  public readonly icon = '';
  public readonly available = true;
  private game: ChessGame | null = null;
  private helpModal: GameHelpModal | null = null;

  public renderIcon(container: HTMLElement): void {
    const canvas = document.createElement('canvas');
    canvas.className = 'game-card-icon-canvas';
    const dpr = window.devicePixelRatio || 1;
    const size = Math.round(128 * dpr);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const palette = CHESS_PALETTES[0];
      const cell = size / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#6e5c4d' : '#352e29';
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }
      }
      const pieceRenderer = new ChessPieceRenderer();
      pieceRenderer.render(
        ctx,
        { color: 'b', type: 'k' },
        cell * 0.54,
        cell * 0.54,
        cell * 0.92,
        palette
      );
      pieceRenderer.render(
        ctx,
        { color: 'w', type: 'n' },
        cell * 1.46,
        cell * 1.46,
        cell * 0.92,
        palette
      );
    }
    container.appendChild(canvas);
  }

  public openPvpMatch(matchId: number): void {
    if (this.game) {
      void this.game.openPvpMatch(matchId);
    }
  }

  public mount(container: HTMLElement, context?: GameRuntimeContext): void {
    const initialUnlocked = Math.min(
      MAX_CHESS_LEVEL,
      Math.max(1, context?.stats?.user.best_level ?? 1)
    );
    const app = document.createElement('div');
    app.className = 'chess-app';
    const controls = document.createElement('div');
    controls.className = 'chess-controls';
    const levelSelect = document.createElement('select');
    levelSelect.className = 'chess-select';
    levelSelect.setAttribute('aria-label', 'Уровень соперника');
    const pvpSwitchBtn = this.createActionButton(
      '♟',
      'К игроку',
      'Переключиться между партией с игроком и компьютером',
      'chess-btn chess-btn-toggle hidden'
    );
    const twoPlayersBtn = this.createActionButton(
      '👥',
      'Вдвоём',
      'Режим игры вдвоём на одном экране',
      'chess-btn chess-btn-toggle'
    );
    const colorBtn = this.createActionButton('♔', 'Цвет: Белые', 'Выбрать цвет фигур');
    const analysisBtn = this.createActionButton(
      '🔍',
      'Обдумывание',
      'Режим обдумывания вариантов',
      'chess-btn chess-btn-toggle'
    );
    const hintBtn = this.createActionButton('💡', 'Подсказка', 'Показать лучший ход');
    const resignBtn = this.createActionButton(
      '🏳',
      'Сдаться',
      'Сдаться в текущей партии',
      'chess-btn chess-btn-danger'
    );
    const historyBtn = this.createActionButton('📜', 'История', 'История партий и статистика');
    const newGameBtn = this.createActionButton(
      '➕',
      'Новая партия',
      'Начать новую партию',
      'chess-btn chess-btn-primary'
    );
    controls.append(
      levelSelect,
      pvpSwitchBtn,
      twoPlayersBtn,
      colorBtn,
      analysisBtn,
      hintBtn,
      resignBtn,
      historyBtn,
      newGameBtn
    );
    const hud = document.createElement('div');
    hud.className = 'chess-hud';
    const eloEl = this.createStatBox(hud, 'Рейтинг / Движок');
    const statusEl = this.createStatBox(hud, 'Статус');
    const scoreEl = this.createStatBox(hud, 'Очки партии');
    const bestLevelEl = this.createStatBox(hud, 'Прогресс');
    const mainLayout = document.createElement('div');
    mainLayout.className = 'chess-main-layout';
    const boardColumn = document.createElement('div');
    boardColumn.className = 'chess-board-column';
    const capturedTop = document.createElement('div');
    capturedTop.className = 'chess-captured-bar';
    const boardWrap = document.createElement('div');
    boardWrap.className = 'chess-board-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'chess-canvas';
    const promoOverlay = this.buildPromotionOverlay();
    const historyModal = this.buildHistoryOverlay();
    boardWrap.append(canvas, promoOverlay, historyModal.overlay);
    const capturedBottom = document.createElement('div');
    capturedBottom.className = 'chess-captured-bar';
    boardColumn.append(capturedTop, boardWrap, capturedBottom);
    const notationPanel = document.createElement('div');
    notationPanel.className = 'chess-notation-panel';
    const navBar = document.createElement('div');
    navBar.className = 'chess-nav-bar';
    const navFirstBtn = this.createNavButton('|<', 'В начало партии');
    const navPrevBtn = this.createNavButton('<', 'Предыдущий ход');
    const navNextBtn = this.createNavButton('>', 'Следующий ход');
    const navLastBtn = this.createNavButton('>|', 'В конец партии');
    const engineAnalysisBtn = this.createActionButton(
      '📊',
      'Анализ',
      'Включить анализ позиции Stockfish (Топ-3 линии)',
      'chess-nav-btn chess-btn-analysis'
    );
    navBar.append(navFirstBtn, navPrevBtn, navNextBtn, navLastBtn, engineAnalysisBtn);
    const movesList = document.createElement('div');
    movesList.className = 'chess-moves-list';
    const analysisPanel = document.createElement('div');
    analysisPanel.className = 'chess-analysis-panel hidden';
    notationPanel.append(navBar, movesList, analysisPanel);
    mainLayout.append(boardColumn, notationPanel);
    app.append(controls, hud, mainLayout);
    container.appendChild(app);
    this.game = new ChessGame(
      {
        canvas,
        capturedTopElement: capturedTop,
        capturedBottomElement: capturedBottom,
        levelSelect,
        pvpSwitchButton: pvpSwitchBtn,
        twoPlayersButton: twoPlayersBtn,
        colorButton: colorBtn,
        analysisButton: analysisBtn,
        engineAnalysisButton: engineAnalysisBtn,
        hintButton: hintBtn,
        resignButton: resignBtn,
        historyButton: historyBtn,
        newGameButton: newGameBtn,
        eloElement: eloEl,
        statusElement: statusEl,
        scoreElement: scoreEl,
        bestLevelElement: bestLevelEl,
        movesListElement: movesList,
        analysisPanelElement: analysisPanel,
        navFirstButton: navFirstBtn,
        navPrevButton: navPrevBtn,
        navNextButton: navNextBtn,
        navLastButton: navLastBtn,
        promotionOverlay: promoOverlay,
        historyOverlay: historyModal.overlay,
        historyListElement: historyModal.list,
        historyCloseButton: historyModal.closeBtn
      },
      initialUnlocked,
      (score: number, unlockedLevel: number, movesCount: number) => {
        if (context) {
          void context
            .onGameOver({ score, level: unlockedLevel, lines: movesCount })
            .then(updated => {
              if (updated && this.game) {
                this.game.setUnlockedLevel(updated.user.best_level);
              }
            });
        }
      }
    );
    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.className = 'game-modal-action-btn';
    infoBtn.title = 'О режиме прокачки';
    infoBtn.setAttribute('aria-label', 'О режиме прокачки');
    infoBtn.textContent = '?';
    this.helpModal = new GameHelpModal(app, 'Шахматы: Прокачка', this.createHelpEntries(), isOpen => {
      this.game?.setPaused(isOpen);
      infoBtn.classList.toggle('active', isOpen);
    });
    infoBtn.addEventListener('click', () => {
      if (this.helpModal?.isOpen()) {
        this.helpModal.close();
      } else {
        this.helpModal?.open();
      }
    });
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.appendChild(infoBtn);
    }
    this.game.bindPvp(context?.pvpService, context?.currentUserId, context?.pendingPvpMatchId);
  }

  private createActionButton(
    icon: string,
    label: string,
    title: string,
    className: string = 'chess-btn'
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.title = title;
    btn.setAttribute('aria-label', label);
    const iconSpan = document.createElement('span');
    iconSpan.className = 'chess-btn-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.textContent = icon;
    const labelSpan = document.createElement('span');
    labelSpan.className = 'chess-btn-label';
    labelSpan.textContent = label;
    btn.append(iconSpan, labelSpan);
    return btn;
  }

  public unmount(): void {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.helpModal = null;
  }

  private createNavButton(label: string, title: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chess-nav-btn';
    btn.textContent = label;
    btn.title = title;
    return btn;
  }

  private createStatBox(parent: HTMLElement, label: string): HTMLElement {
    const box = document.createElement('div');
    box.className = 'chess-stat';
    const title = document.createElement('span');
    title.className = 'chess-stat-label';
    title.textContent = label;
    const value = document.createElement('strong');
    value.className = 'chess-stat-value';
    value.textContent = '—';
    box.append(title, value);
    parent.appendChild(box);
    return value;
  }

  private buildPromotionOverlay(): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'chess-promo-overlay hidden';
    const card = document.createElement('div');
    card.className = 'chess-promo-card';
    const items: { code: PromotionPiece; label: string }[] = [
      { code: 'q', label: 'Ферзь' },
      { code: 'r', label: 'Ладья' },
      { code: 'b', label: 'Слон' },
      { code: 'n', label: 'Конь' }
    ];
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chess-promo-btn';
      btn.dataset.promo = item.code;
      btn.textContent = item.label;
      card.appendChild(btn);
    });
    overlay.appendChild(card);
    return overlay;
  }

  private buildHistoryOverlay(): {
    overlay: HTMLElement;
    list: HTMLElement;
    closeBtn: HTMLButtonElement;
  } {
    const overlay = document.createElement('div');
    overlay.className = 'chess-history-overlay hidden';
    const card = document.createElement('div');
    card.className = 'chess-history-card';
    const header = document.createElement('div');
    header.className = 'chess-history-header';
    const title = document.createElement('h3');
    title.className = 'chess-history-title';
    title.textContent = 'История партий';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'chess-btn';
    closeBtn.textContent = 'Закрыть';
    header.append(title, closeBtn);
    const list = document.createElement('div');
    list.className = 'chess-history-list';
    card.append(header, list);
    overlay.appendChild(card);
    return { overlay, list, closeBtn };
  }

  private createHelpEntries(): HelpEntry[] {
    const pieceRenderer = new ChessPieceRenderer();
    const palette = CHESS_PALETTES[0];
    return [
      {
        section: 'Система очков и прокачки',
        name: 'Оценка каждого хода',
        stats: '! +25 • Хороший +15 • ?! +5 • ? -5 • ?? -15 (× уровень)',
        description: 'Stockfish оценивает каждый ваш ход в сантипешках. Точные ходы приносят очки даже в сложных партиях, а победа на максимальном уровне открывает следующего соперника.',
        render: (ctx, size) => {
          pieceRenderer.render(
            ctx,
            { color: 'w', type: 'k' },
            size / 2,
            size / 2,
            size * 0.9,
            palette
          );
        }
      },
      {
        section: 'Режим обдумывания и запись ходов',
        name: 'Анализ вариантов и история',
        stats: 'Стрелки ← → • Клик по ходу • Автосохранение',
        description: 'Каждый ход сохраняется в базу. Недоигранная партия автоматически восстанавливается при следующем открытии.',
        render: (ctx, size) => {
          pieceRenderer.render(
            ctx,
            { color: 'b', type: 'q' },
            size / 2,
            size / 2,
            size * 0.9,
            palette
          );
        }
      }
    ];
  }
}
