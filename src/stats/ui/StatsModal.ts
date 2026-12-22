import { AuthSessionStore } from '../../auth/state/AuthSessionStore.js';
import { ChessSessionApiClient } from '../../games/chess/api/ChessSessionApiClient.js';
import { UserChessRatings } from '../../games/chess/core/Types.js';
import { AllStatsBundle, StatsApiClient } from '../api/StatsApiClient.js';
import { HistoryTable } from './HistoryTable.js';
import { LeaderboardTable } from './LeaderboardTable.js';
type StatsViewMode = 'leaderboard' | 'history';

export class StatsModal {
  private statsApi: StatsApiClient;
  private chessSessionApi: ChessSessionApiClient;
  private authStore: AuthSessionStore;
  private backdrop: HTMLDivElement;
  private contentContainer: HTMLDivElement;
  private viewMode: StatsViewMode = 'leaderboard';
  private selectedGameId: string = 'snake';
  private cachedData: AllStatsBundle | null = null;
  private chessRatings: UserChessRatings | null = null;

  constructor(
    statsApi: StatsApiClient,
    authStore: AuthSessionStore,
    chessSessionApi: ChessSessionApiClient
  ) {
    this.statsApi = statsApi;
    this.authStore = authStore;
    this.chessSessionApi = chessSessionApi;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'stats-modal-backdrop hidden';
    this.backdrop.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.backdrop) {
        this.close();
      }
    });
    const card = document.createElement('div');
    card.className = 'stats-modal-card';
    const header = document.createElement('div');
    header.className = 'stats-modal-header';
    const title = document.createElement('h3');
    title.className = 'stats-modal-title';
    title.textContent = 'Статистика и рекорды';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'game-modal-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.append(title, closeBtn);
    this.contentContainer = document.createElement('div');
    this.contentContainer.className = 'auth-form';
    card.append(header, this.contentContainer);
    this.backdrop.appendChild(card);
    document.body.appendChild(this.backdrop);
    window.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !this.backdrop.classList.contains('hidden')) {
        this.close();
      }
    });
  }

  public async open(): Promise<void> {
    this.contentContainer.innerHTML = '';
    const loading = document.createElement('div');
    loading.className = 'stats-empty';
    loading.textContent = 'Загрузка...';
    this.contentContainer.appendChild(loading);
    this.backdrop.classList.remove('hidden');
    const [allStats, chessHistory] = await Promise.all([
      this.statsApi.fetchAllStats(),
      this.chessSessionApi.fetchHistoryAndStats()
    ]);
    this.cachedData = allStats;
    this.chessRatings = chessHistory.ratings ?? null;
    this.render();
  }

  public close(): void {
    this.backdrop.classList.add('hidden');
  }

  private render(): void {
    this.contentContainer.innerHTML = '';
    if (!this.cachedData) {
      const empty = document.createElement('div');
      empty.className = 'stats-empty';
      empty.textContent = 'Не удалось загрузить статистику';
      this.contentContainer.appendChild(empty);
      return;
    }
    const personalHeader = document.createElement('div');
    personalHeader.className = 'stats-section-title';
    personalHeader.textContent = 'Личные рекорды';
    const summaryGrid = document.createElement('div');
    summaryGrid.className = 'stats-summary-grid';
    this.cachedData.games.forEach(game => {
      const box = document.createElement('div');
      box.className = 'stats-game-box';
      const title = document.createElement('div');
      title.className = 'stats-game-title';
      title.textContent = game.title ?? game.game_id;
      const scoreRow = this.createStatLine('Лучший счёт', game.best_score.toString());
      const levelLabel = game.game_id === 'dungeon' ? 'Макс. этаж' : 'Макс. уровень';
      const levelRow = this.createStatLine(levelLabel, game.best_level.toString());
      const gamesRow = this.createStatLine('Сыграно игр', game.games_played.toString());
      box.append(title, scoreRow, levelRow, gamesRow);
      if (game.game_id === 'tetris') {
        box.appendChild(this.createStatLine('Макс. линий', game.best_lines.toString()));
      }
      if (game.game_id === 'chess' && this.chessRatings) {
        box.append(
          this.createStatLine('Рейтинг (Бот)', this.chessRatings.bot_elo.toString()),
          this.createStatLine('Рейтинг (PvP)', this.chessRatings.pvp_elo.toString()),
          this.createStatLine('Рейтинг (Задачи)', this.chessRatings.puzzle_elo.toString())
        );
      }
      summaryGrid.appendChild(box);
    });
    const modeTabs = document.createElement('div');
    modeTabs.className = 'stats-view-tabs';
    const boardTab = document.createElement('button');
    boardTab.type = 'button';
    boardTab.className = this.viewMode === 'leaderboard' ? 'stats-tab active' : 'stats-tab';
    boardTab.textContent = 'Таблица лидеров';
    boardTab.addEventListener('click', () => {
      this.viewMode = 'leaderboard';
      this.render();
    });
    const historyTab = document.createElement('button');
    historyTab.type = 'button';
    historyTab.className = this.viewMode === 'history' ? 'stats-tab active' : 'stats-tab';
    historyTab.textContent = 'История игр';
    historyTab.addEventListener('click', () => {
      this.viewMode = 'history';
      this.render();
    });
    modeTabs.append(boardTab, historyTab);
    this.contentContainer.append(personalHeader, summaryGrid, modeTabs);
    if (this.viewMode === 'leaderboard') {
      const gameTabs = document.createElement('div');
      gameTabs.className = 'stats-tabs';
      this.cachedData.games.forEach(game => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = game.game_id === this.selectedGameId ? 'stats-tab active' : 'stats-tab';
        tab.textContent = game.title ?? game.game_id;
        tab.addEventListener('click', () => {
          this.selectedGameId = game.game_id;
          this.render();
        });
        gameTabs.appendChild(tab);
      });
      const currentUsername = this.authStore.getUser()?.username ?? '';
      const entries = this.cachedData.leaderboards[this.selectedGameId] ?? [];
      this.contentContainer.append(
        gameTabs,
        LeaderboardTable.render(entries, this.selectedGameId, currentUsername)
      );
    } else {
      this.contentContainer.appendChild(HistoryTable.render(this.cachedData.history));
    }
  }

  private createStatLine(label: string, value: string): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'stats-game-row';
    const name = document.createElement('span');
    name.textContent = label;
    const val = document.createElement('strong');
    val.textContent = value;
    row.append(name, val);
    return row;
  }
}
