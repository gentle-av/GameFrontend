import { ChessPvpService } from '../../games/chess/core/ChessPvpService.js';
import { PvpMatch } from '../../games/chess/core/Types.js';

export class PvpMatchesShortcut {
  private shortcutBtn: HTMLButtonElement;
  private dropdown: HTMLDivElement;
  private listElement: HTMLUListElement;
  private pvpService: ChessPvpService;
  private currentUserId: () => number;
  private onOpenMatch: (matchId: number) => void;
  private onBeforeOpenMenu: () => void;
  private isOpen: boolean = false;

  constructor(
    parent: HTMLElement,
    pvpService: ChessPvpService,
    currentUserId: () => number,
    onOpenMatch: (matchId: number) => void,
    onBeforeOpenMenu: () => void
  ) {
    this.pvpService = pvpService;
    this.currentUserId = currentUserId;
    this.onOpenMatch = onOpenMatch;
    this.onBeforeOpenMenu = onBeforeOpenMenu;
    this.shortcutBtn = document.createElement('button');
    this.shortcutBtn.type = 'button';
    this.shortcutBtn.className = 'presence-pvp-badge hidden';
    this.shortcutBtn.title = 'Активные партии с игроками';
    this.shortcutBtn.addEventListener('click', (event: MouseEvent) => {
      event.stopPropagation();
      const matches = this.pvpService.getState().active_matches;
      if (matches.length === 0) {
        return;
      }
      if (matches.length === 1) {
        this.close();
        this.onOpenMatch(matches[0].id);
        return;
      }
      this.onBeforeOpenMenu();
      this.toggle();
    });
    this.dropdown = document.createElement('div');
    this.dropdown.className = 'presence-dropdown presence-pvp-dropdown hidden';
    this.listElement = document.createElement('ul');
    this.listElement.className = 'presence-widget__list';
    this.dropdown.appendChild(this.listElement);
    parent.append(this.shortcutBtn, this.dropdown);
    this.pvpService.subscribe(state => this.update(state.active_matches));
  }

  public close(): void {
    this.isOpen = false;
    this.dropdown.classList.add('hidden');
  }

  private toggle(): void {
    this.isOpen = !this.isOpen;
    this.dropdown.classList.toggle('hidden', !this.isOpen);
  }

  private update(matches: PvpMatch[]): void {
    if (matches.length === 0) {
      this.shortcutBtn.classList.add('hidden');
      this.close();
      return;
    }
    const myId = this.currentUserId();
    const myTurnCount = matches.filter(m => {
      const myColor = m.white_user_id === myId ? 'w' : 'b';
      return m.turn === myColor;
    }).length;
    this.shortcutBtn.classList.remove('hidden');
    this.shortcutBtn.classList.toggle('is-my-turn', myTurnCount > 0);
    const suffix = matches.length > 1 ? ' ▾' : '';
    this.shortcutBtn.textContent =
      myTurnCount > 0
        ? `♟ Ваш ход (${matches.length})${suffix}`
        : `♟ Партия (${matches.length})${suffix}`;
    this.renderList(matches);
  }

  private renderList(matches: PvpMatch[]): void {
    this.listElement.innerHTML = '';
    const myId = this.currentUserId();
    for (const match of matches) {
      const isWhite = match.white_user_id === myId;
      const myColor = isWhite ? 'w' : 'b';
      const opponentName = isWhite ? match.black_username : match.white_username;
      const isMyTurn = match.turn === myColor;
      const item = document.createElement('li');
      item.className = 'presence-widget__item presence-pvp-item';
      const colorIcon = document.createElement('span');
      colorIcon.textContent = isWhite ? '♔' : '♚';
      const name = document.createElement('span');
      name.className = 'presence-widget__username';
      name.textContent = opponentName;
      const badge = document.createElement('span');
      badge.className = isMyTurn ? 'presence-pvp-turn-tag is-active' : 'presence-pvp-turn-tag';
      badge.textContent = isMyTurn ? 'Ваш ход' : 'Ожидание';
      item.append(colorIcon, name, badge);
      item.addEventListener('click', (event: MouseEvent) => {
        event.stopPropagation();
        this.close();
        this.onOpenMatch(match.id);
      });
      this.listElement.appendChild(item);
    }
  }
}
