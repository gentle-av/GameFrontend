import { ChessPvpService } from '../../games/chess/core/ChessPvpService.js';
import { PresenceTracker } from '../core/PresenceTracker.js';
import { OnlineUser } from '../core/PresenceTypes.js';
import { PvpMatchesShortcut } from './PvpMatchesShortcut.js';

export class OnlineUsersWidget {
  private container: HTMLDivElement;
  private toggleBtn: HTMLButtonElement;
  private headerTitle: HTMLSpanElement;
  private dropdown: HTMLDivElement;
  private listElement: HTMLUListElement;
  private pvpShortcut: PvpMatchesShortcut;
  private tracker: PresenceTracker;
  private pvpService: ChessPvpService;
  private currentUserId: () => number;
  private refreshTimer: number | null = null;
  private isOpen: boolean = false;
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
      this.pvpShortcut.close();
      this.toggleDropdown();
    });
    this.dropdown = document.createElement('div');
    this.dropdown.className = 'presence-dropdown hidden';
    this.listElement = document.createElement('ul');
    this.listElement.className = 'presence-widget__list';
    this.dropdown.appendChild(this.listElement);
    this.container.append(this.toggleBtn, this.dropdown);
    this.pvpShortcut = new PvpMatchesShortcut(
      this.container,
      pvpService,
      currentUserId,
      onOpenPvpMatch,
      () => this.closeDropdown()
    );
    parent.appendChild(this.container);
    document.addEventListener('click', (event: MouseEvent) => {
      if (!this.container.contains(event.target as Node)) {
        this.closeDropdown();
        this.pvpShortcut.close();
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
        item.appendChild(this.createChallengeButton(user));
      }
      this.listElement.appendChild(item);
    }
  }

  private createChallengeButton(user: OnlineUser): HTMLButtonElement {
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
    return challengeBtn;
  }
}
