import { ChessSessionApiClient } from '../api/ChessSessionApiClient.js';
import { PVP_ONLINE_LEVEL, TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
import { ChessSanFormatter } from '../core/ChessSanFormatter.js';
import { ChessDetailedStats, SavedChessGame, UserChessRatings } from '../core/Types.js';

export class ChessHistoryModal {
  private overlay: HTMLElement;
  private listElement: HTMLElement;
  private sessionApi: ChessSessionApiClient;
  private sanFormatter: ChessSanFormatter;
  private onSelectGame: (item: SavedChessGame) => void;
  private onRatingsLoaded?: (ratings: UserChessRatings) => void;

  constructor(
    overlay: HTMLElement,
    listElement: HTMLElement,
    closeButton: HTMLButtonElement,
    sessionApi: ChessSessionApiClient,
    onSelectGame: (item: SavedChessGame) => void,
    onRatingsLoaded?: (ratings: UserChessRatings) => void
  ) {
    this.overlay = overlay;
    this.listElement = listElement;
    this.sessionApi = sessionApi;
    this.sanFormatter = new ChessSanFormatter();
    this.onSelectGame = onSelectGame;
    this.onRatingsLoaded = onRatingsLoaded;
    closeButton.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.overlay) {
        this.close();
      }
    });
  }

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  public close(): void {
    this.overlay.classList.add('hidden');
  }

  public async open(): Promise<void> {
    this.listElement.innerHTML = '';
    const loading = document.createElement('div');
    loading.className = 'chess-history-empty';
    loading.textContent = 'Загрузка статистики и партий...';
    this.listElement.appendChild(loading);
    this.overlay.classList.remove('hidden');
    const { games, stats, ratings } = await this.sessionApi.fetchHistoryAndStats();
    if (ratings) {
      this.onRatingsLoaded?.(ratings);
    }
    this.listElement.innerHTML = '';
    if (stats) {
      this.listElement.appendChild(this.createStatsSummary(stats, ratings));
    }
    if (games.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chess-history-empty';
      empty.textContent = 'Завершённых партий пока нет. Доиграйте партию, чтобы открыть её повтор.';
      this.listElement.appendChild(empty);
      return;
    }
    const sectionTitle = document.createElement('div');
    sectionTitle.className = 'chess-history-section-label';
    sectionTitle.textContent = 'Партии (нажмите, чтобы открыть)';
    this.listElement.appendChild(sectionTitle);
    games.forEach(item => {
      this.listElement.appendChild(this.createHistoryRow(item));
    });
  }

  private createStatsSummary(
    stats: ChessDetailedStats,
    ratings?: UserChessRatings
  ): HTMLElement {
    const grid = document.createElement('div');
    grid.className = 'chess-stats-summary';
    const avgSec = (stats.avg_player_think_ms / 1000).toFixed(1);
    const totalMin = Math.max(1, Math.round(stats.total_player_think_ms / 60000));
    const bestMoves = stats.best_moves ?? 0;
    const goodMoves = stats.good_moves ?? 0;
    const inaccuracies = stats.inaccuracies ?? 0;
    const mistakes = stats.mistakes ?? 0;
    const blunders = stats.blunders ?? 0;
    const avgCpl = stats.avg_cp_loss ?? 0;
    const movePts = stats.total_move_points ?? 0;
    const cards: { label: string; value: string }[] = [];
    if (ratings) {
      cards.push(
        { label: 'Рейтинг: Бот / PvP', value: `${ratings.bot_elo} / ${ratings.pvp_elo}` },
        { label: 'Рейтинг задач', value: `${ratings.puzzle_elo}` }
      );
    }
    cards.push(
      {
        label: 'Партий (В/П/Н)',
        value: `${stats.total_games} (${stats.wins}/${stats.losses}/${stats.draws})`
      },
      { label: 'Очки за точность', value: `${movePts} (ср. потеря ${avgCpl} cp)` },
      { label: 'Точные / Хорошие', value: `${bestMoves} (!) / ${goodMoves}` },
      { label: 'Неточн. / Ошиб. / Зевки', value: `${inaccuracies} / ${mistakes} / ${blunders}` },
      { label: 'Среднее время хода', value: `${avgSec} с (${stats.total_player_moves} ход.)` },
      {
        label: 'Обдумывания / Подсказки',
        value: `${stats.analysis_moves} (~${totalMin} м) • ${stats.hints_used}`
      }
    );
    cards.forEach(c => {
      const box = document.createElement('div');
      box.className = 'chess-summary-cell';
      const lbl = document.createElement('span');
      lbl.className = 'chess-summary-label';
      lbl.textContent = c.label;
      const val = document.createElement('strong');
      val.className = 'chess-summary-value';
      val.textContent = c.value;
      box.append(lbl, val);
      grid.appendChild(box);
    });
    return grid;
  }

  private createHistoryRow(item: SavedChessGame): HTMLElement {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'chess-history-item';
    const top = document.createElement('div');
    top.className = 'chess-history-top';
    const badge = document.createElement('span');
    const resultLabel = item.result === 'WIN' ? 'Победа' : item.result === 'LOSS' ? 'Поражение' : 'Ничья';
    badge.className = `chess-history-badge chess-res-${item.result.toLowerCase()}`;
    badge.textContent = resultLabel;
    const meta = document.createElement('span');
    meta.className = 'chess-history-meta';
    const levelLabel =
      item.level === PVP_ONLINE_LEVEL
        ? 'Онлайн PvP'
        : item.level === TWO_PLAYERS_LEVEL
          ? 'Вдвоём'
          : `Уровень ${item.level}`;
    meta.textContent = `${levelLabel} • ${item.moves_count} ход. • ${item.score} очк.`;
    const date = document.createElement('span');
    date.className = 'chess-history-date';
    date.textContent = this.formatDate(item.played_at);
    top.append(badge, meta, date);
    const preview = document.createElement('div');
    preview.className = 'chess-history-moves';
    preview.textContent = this.sanFormatter.formatPreview(item.san_moves);
    row.append(top, preview);
    row.addEventListener('click', () => {
      this.close();
      this.onSelectGame(item);
    });
    return row;
  }

  private formatDate(raw: string): string {
    const parts = raw.split(' ');
    if (parts.length !== 2) {
      return raw;
    }
    const d = parts[0].split('-');
    const t = parts[1].split(':');
    if (d.length !== 3 || t.length < 2) {
      return raw;
    }
    return `${d[2]}.${d[1]} ${t[0]}:${t[1]}`;
  }
}
