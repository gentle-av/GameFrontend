import { ChessEngineClient } from '../core/ChessEngineClient.js';
import { ChessSanFormatter } from '../core/ChessSanFormatter.js';
import { SavedChessGame } from '../core/Types.js';

export class ChessHistoryModal {
  private overlay: HTMLElement;
  private listElement: HTMLElement;
  private engineClient: ChessEngineClient;
  private sanFormatter: ChessSanFormatter;
  private onSelectGame: (item: SavedChessGame) => void;

  constructor(
    overlay: HTMLElement,
    listElement: HTMLElement,
    closeButton: HTMLButtonElement,
    engineClient: ChessEngineClient,
    onSelectGame: (item: SavedChessGame) => void
  ) {
    this.overlay = overlay;
    this.listElement = listElement;
    this.engineClient = engineClient;
    this.sanFormatter = new ChessSanFormatter();
    this.onSelectGame = onSelectGame;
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
    loading.textContent = 'Загрузка партий...';
    this.listElement.appendChild(loading);
    this.overlay.classList.remove('hidden');
    const games = await this.engineClient.fetchSavedGames();
    this.listElement.innerHTML = '';
    if (games.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chess-history-empty';
      empty.textContent = 'Сыгранных партий пока нет. Завершите партию, чтобы она сохранилась.';
      this.listElement.appendChild(empty);
      return;
    }
    games.forEach(item => {
      this.listElement.appendChild(this.createHistoryRow(item));
    });
  }

  private createHistoryRow(item: SavedChessGame): HTMLElement {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'chess-history-item';
    const top = document.createElement('div');
    top.className = 'chess-history-top';
    const badge = document.createElement('span');
    const resultLabel =
      item.result === 'WIN' ? 'Победа' : item.result === 'LOSS' ? 'Поражение' : 'Ничья';
    badge.className = `chess-history-badge chess-res-${item.result.toLowerCase()}`;
    badge.textContent = resultLabel;
    const meta = document.createElement('span');
    meta.className = 'chess-history-meta';
    const colorText = item.player_color === 'b' ? 'Чёрные' : 'Белые';
    meta.textContent = `Ур. ${item.level} • ${colorText} • ${item.moves_count} ход.`;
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
