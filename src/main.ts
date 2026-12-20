import { AuthModal } from './auth/AuthModal.js';
import { AuthService, AuthUser } from './auth/AuthService.js';
import { ArrowsModule } from './games/arrows/ArrowsModule.js';
import { ChessModule } from './games/chess/ChessModule.js';
import { ChessPvpService } from './games/chess/core/ChessPvpService.js';
import { ChessPvpBanner } from './games/chess/ui/ChessPvpBanner.js';
import { DungeonModule } from './games/dungeon/DungeonModule.js';
import { SnakeModule } from './games/snake/SnakeModule.js';
import { TetrisModule } from './games/tetris/TetrisModule.js';
import { GameRegistry } from './portal/GameRegistry.js';
import { PortalApp } from './portal/PortalApp.js';
import { OnlineUsersWidget } from './presence/OnlineUsersWidget.js';
import { PresenceTracker } from './presence/PresenceTracker.js';
import { StatsModal } from './stats/StatsModal.js';
import { StatsService } from './stats/StatsService.js';

function bindAutoHideScrollbars(): void {
  const timers = new WeakMap<HTMLElement, number>();
  window.addEventListener(
    'scroll',
    (event: Event) => {
      const target =
        event.target === document ? document.documentElement : (event.target as HTMLElement | null);
      if (!target || !target.classList) {
        return;
      }
      target.classList.add('is-scrolling');
      const existing = timers.get(target);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      const timerId = window.setTimeout(() => {
        target.classList.remove('is-scrolling');
        timers.delete(target);
      }, 700);
      timers.set(target, timerId);
    },
    true
  );
}

function createHeaderPresenceHost(): HTMLElement | null {
  const header = document.getElementById('portal-header');
  const titleEl = document.getElementById('portal-title');
  if (!header || !titleEl) {
    return null;
  }
  const group = document.createElement('div');
  group.className = 'portal-title-group';
  header.insertBefore(group, titleEl);
  group.appendChild(titleEl);
  return group;
}

function renderAuthBar(
  container: HTMLElement,
  user: AuthUser | null,
  authService: AuthService,
  statsModal: StatsModal
): void {
  container.innerHTML = '';
  if (user) {
    const statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.className = 'auth-btn';
    statsBtn.textContent = 'Статистика';
    statsBtn.addEventListener('click', () => {
      void statsModal.open();
    });
    const badge = document.createElement('span');
    badge.className = 'auth-user-badge';
    badge.textContent = user.username;
    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'auth-btn auth-btn-danger';
    logoutBtn.textContent = 'Выйти';
    logoutBtn.addEventListener('click', () => {
      void authService.logout();
    });
    container.append(statsBtn, badge, logoutBtn);
  }
}

async function bootstrap(): Promise<void> {
  bindAutoHideScrollbars();
  const lobby = document.getElementById('portal-lobby');
  const modal = document.getElementById('game-modal');
  const modalTitle = document.getElementById('game-modal-title');
  const stage = document.getElementById('portal-stage');
  const closeBtn = document.getElementById('game-modal-close') as HTMLButtonElement | null;
  const authBar = document.getElementById('portal-auth-bar');
  if (!lobby || !modal || !modalTitle || !stage || !closeBtn) {
    return;
  }
  const authService = new AuthService();
  const authModal = new AuthModal(authService);
  const presenceTracker = new PresenceTracker(() => authService.getSessionId());
  const pvpService = new ChessPvpService(authService);
  let portalRef: PortalApp | null = null;
  new ChessPvpBanner(pvpService, matchId => {
    void portalRef?.openPvpChessMatch(matchId);
  });
  const presenceHost = createHeaderPresenceHost() ?? lobby;
  const onlineWidget = new OnlineUsersWidget(
    presenceHost,
    presenceTracker,
    pvpService,
    () => Number(authService.getUser()?.userId ?? 0),
    matchId => {
      void portalRef?.openPvpChessMatch(matchId);
    }
  );
  const statsService = new StatsService(authService);
  const statsModal = new StatsModal(statsService, authService);
  await authService.checkSession();
  if (authBar) {
    authService.subscribe(user => renderAuthBar(authBar, user, authService, statsModal));
  }
  const registry = new GameRegistry();
  registry.register(new SnakeModule());
  registry.register(new TetrisModule());
  registry.register(new DungeonModule());
  registry.register(new ArrowsModule());
  registry.register(new ChessModule());
  const portal = new PortalApp(
    registry,
    lobby,
    modal,
    modalTitle,
    stage,
    closeBtn,
    authService,
    authModal,
    statsService,
    presenceTracker,
    onlineWidget,
    pvpService
  );
  portalRef = portal;
  portal.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
