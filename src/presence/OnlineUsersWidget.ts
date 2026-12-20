import { ChessPvpService } from '../games/chess/core/ChessPvpService.js';
import { PvpMatch } from '../games/chess/core/Types.js';
import { PresenceTracker } from './PresenceTracker.js';
import { OnlineUser } from './PresenceTypes.js';

export class OnlineUsersWidget {
  private container: HTMLElement;
  private toggleBtn: HTMLButtonElement;
  private headerTitle: HTMLElement;
  private dropdown: HTMLElement;
  private listElement: HTMLElement;
  private pvpShortcutBtn: HTMLButtonElement;
  private pvpDropdown: HTMLElement;
  private pvpListElement: HTMLElement;
  private tracker: PresenceTracker;
  private pvpService: ChessPvpService;
  private currentUserId: () => number;
  private onOpenPvpMatch: (matchId: number) => void;
  private refreshTimer: number | null = null;
  private isOpen: boolean = false;
  private isPvpMenuOpen: boolean = false;
  private readonly activityLabels: Record<string, string> = {
    portal: 'В меню',
    chess: 'Шахматы',
    snake: 'Змейка',
    tetris: 'Тетрис',
    dungeon: 'Подземелье',
    arrows: 'Стрелки'
  };

  constructor(
    parent: HTMLElement,
    tracker: PresenceTracker,
    pvpService: ChessPvpService,
    currentUserId: () => number,
    onOpenPvpMatch: (matchId: number) => void
  ) {
    this.tracker = tracker;
    this.pvpService = pvpService;
    this.currentUserId = currentUserId;
    this.onOpenPvpMatch = onOpenPvpMatch;
    this.container = document.createElement('div');
    this.container.className = 'presence-widget';
    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.className = 'presence-badge';
    this.toggleBtn.title = 'Пользователи онлайн';
    const badgeDot = document.createElement('span');
    badgeDot.className = 'presence-badge__dot';
    this.headerTitle = document.createElement('span');
    this.headerTitle.className = 'presence-widget__header';
    this.headerTitle.textContent = 'Онлайн (0)';
    this.toggleBtn.append(badgeDot, this.headerTitle);
    this.toggleBtn.addEventListener('click', (event: MouseEvent) => {
      event.stopPropagation();
      this.closePvpDropdown();
      this.toggleDropdown();
    });
    this.pvpShortcutBtn = document.createElement('button');
    this.pvpShortcutBtn.type = 'button';
    this.pvpShortcutBtn.className = 'presence-pvp-badge hidden';
    this.pvpShortcutBtn.title = 'Активные партии с игроками';
    this.pvpShortcutBtn.addEventListener('click', (event: MouseEvent) => {
      event.stopPropagation();
      const matches = this.pvpService.getState().active_matches;
      if (matches.length === 0) {
        return;
      }
      if (matches.length === 1) {
        this.closePvpDropdown();
        this.onOpenPvpMatch(matches[0].id);
        return;
      }
      this.closeDropdown();
      this.togglePvpDropdown();
    });
    this.dropdown = document.createElement('div');
    this.dropdown.className = 'presence-dropdown hidden';
    this.listElement = document.createElement('ul');
    this.listElement.className = 'presence-widget__list';
    this.dropdown.appendChild(this.listElement);
    this.pvpDropdown = document.createElement('div');
    this.pvpDropdown.className = 'presence-dropdown presence-pvp-dropdown hidden';
    this.pvpListElement = document.createElement('ul');
    this.pvpListElement.className = 'presence-widget__list';
    this.pvpDropdown.appendChild(this.pvpListElement);
    this.container.append(this.toggleBtn, this.pvpShortcutBtn, this.dropdown, this.pvpDropdown);
    parent.appendChild(this.container);
    this.pvpService.subscribe(state => this.updatePvpShortcut(state.active_matches));
    document.addEventListener('click', (event: MouseEvent) => {
      if (!this.container.contains(event.target as Node)) {
        if (this.isOpen) {
          this.closeDropdown();
        }
        if (this.isPvpMenuOpen) {
          this.closePvpDropdown();
        }
      }
    });
  }

  public start(intervalMs: number = 15000): void {
    void this.refresh();
    if (this.refreshTimer !== null) {
      window.clearInterval(this.refreshTimer);
    }
    this.refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.refresh();
      }
    }, intervalMs);
  }

  public stop(): void {
    if (this.refreshTimer !== null) {
      window.clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  public async refresh(): Promise<void> {
    const users = await this.tracker.fetchOnlineUsers();
    this.render(users);
  }

  public destroy(): void {
    this.stop();
    this.container.remove();
  }

  private updatePvpShortcut(matches: PvpMatch[]): void {
    if (matches.length === 0) {
      this.pvpShortcutBtn.classList.add('hidden');
      this.closePvpDropdown();
      return;
    }
    const myId = this.currentUserId();
    const myTurnCount = matches.filter(m => {
      const myColor = m.white_user_id === myId ? 'w' : 'b';
      return m.turn === myColor;
    }).length;
    this.pvpShortcutBtn.classList.remove('hidden');
    this.pvpShortcutBtn.classList.toggle('is-my-turn', myTurnCount > 0);
    const suffix = matches.length > 1 ? ' ▾' : '';
    this.pvpShortcutBtn.textContent =
      myTurnCount > 0
        ? `♟ Ваш ход (${matches.length})${suffix}`
        : `♟ Партия (${matches.length})${suffix}`;
    this.renderPvpMatchesList(matches);
  }

  private renderPvpMatchesList(matches: PvpMatch[]): void {
    this.pvpListElement.innerHTML = '';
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
        this.closePvpDropdown();
        this.onOpenPvpMatch(match.id);
      });
      this.pvpListElement.appendChild(item);
    }
  }

  private togglePvpDropdown(): void {
    this.isPvpMenuOpen = !this.isPvpMenuOpen;
    this.pvpDropdown.classList.toggle('hidden', !this.isPvpMenuOpen);
  }

  private closePvpDropdown(): void {
    this.isPvpMenuOpen = false;
    this.pvpDropdown.classList.add('hidden');
  }

  private toggleDropdown(): void {
    this.isOpen = !this.isOpen;
    this.dropdown.classList.toggle('hidden', !this.isOpen);
    this.toggleBtn.classList.toggle('active', this.isOpen);
  }

  private closeDropdown(): void {
    this.isOpen = false;
    this.dropdown.classList.add('hidden');
    this.toggleBtn.classList.remove('active');
  }

  private render(users: OnlineUser[]): void {
    this.headerTitle.textContent = `Онлайн (${users.length})`;
    this.listElement.innerHTML = '';
    if (users.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'presence-widget__empty';
      empty.textContent = 'Нет активных пользователей';
      this.listElement.appendChild(empty);
      return;
    }
    const myId = this.currentUserId();
    for (const user of users) {
      const item = document.createElement('li');
      item.className = 'presence-widget__item';
      const dot = document.createElement('span');
      dot.className = `presence-widget__dot presence-widget__dot--${user.state}`;
      const name = document.createElement('span');
      name.className = 'presence-widget__username';
      name.textContent = user.username;
      const activity = document.createElement('span');
      activity.className = 'presence-widget__activity';
      activity.textContent = this.activityLabels[user.activity] ?? user.activity;
      item.append(dot, name, activity);
      if (user.user_id !== myId) {
        const challengeBtn = document.createElement('button');
        challengeBtn.type = 'button';
        challengeBtn.className = 'presence-challenge-btn';
        challengeBtn.textContent = '⚔';
        challengeBtn.title = `Пригласить ${user.username} в шахматы`;
        challengeBtn.addEventListener('click', (event: MouseEvent) => {
          event.stopPropagation();
          challengeBtn.disabled = true;
          void this.pvpService.sendChallenge(user.user_id, 'w').then(res => {
            challengeBtn.textContent = res.ok ? '✓' : '!';
            window.setTimeout(() => {
              challengeBtn.textContent = '⚔';
              challengeBtn.disabled = false;
            }, 2000);
          });
        });
        item.appendChild(challengeBtn);
      }
      this.listElement.appendChild(item);
    }
  }
}
