import { AuthSessionStore, AuthUser } from '../state/AuthSessionStore.js';

export class AuthBarView {
  private container: HTMLElement;
  private authStore: AuthSessionStore;
  private onOpenStats: () => void;
  private onOpenControls: () => void;

  constructor(
    container: HTMLElement,
    authStore: AuthSessionStore,
    onOpenStats: () => void,
    onOpenControls: () => void
  ) {
    this.container = container;
    this.authStore = authStore;
    this.onOpenStats = onOpenStats;
    this.onOpenControls = onOpenControls;
    this.authStore.subscribe(user => this.render(user));
  }

  private render(user: AuthUser | null): void {
    this.container.innerHTML = '';
    if (!user) {
      return;
    }
    const controlsBtn = document.createElement('button');
    controlsBtn.type = 'button';
    controlsBtn.className = 'auth-btn auth-btn-controls';
    controlsBtn.textContent = 'Управление';
    controlsBtn.addEventListener('click', () => this.onOpenControls());
    const statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.className = 'auth-btn';
    statsBtn.textContent = 'Статистика';
    statsBtn.addEventListener('click', () => this.onOpenStats());
    const badge = document.createElement('span');
    badge.className = 'auth-user-badge';
    badge.textContent = user.username;
    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'auth-btn auth-btn-danger';
    logoutBtn.textContent = 'Выйти';
    logoutBtn.addEventListener('click', () => {
      void this.authStore.logout();
    });
    this.container.append(controlsBtn, statsBtn, badge, logoutBtn);
  }
}
