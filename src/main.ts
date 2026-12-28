import { AuthSessionStore } from './auth/state/AuthSessionStore.js';
import { AuthBarView } from './auth/ui/AuthBarView.js';
import { AuthModal } from './auth/ui/AuthModal.js';
import { ApiClient } from './core/http/ApiClient.js';
import { ScrollbarAutoHide } from './core/utils/ScrollbarAutoHide.js';
import { ArrowsModule } from './games/arrows/ArrowsModule.js';
import { ChessSessionApiClient } from './games/chess/api/ChessSessionApiClient.js';
import { ChessModule } from './games/chess/ChessModule.js';
import { ChessPvpService } from './games/chess/pvp/ChessPvpService.js';
import { ChessPvpBanner } from './games/chess/ui/ChessPvpBanner.js';
import { DungeonModule } from './games/dungeon/DungeonModule.js';
import { SnakeModule } from './games/snake/SnakeModule.js';
import { TetrisModule } from './games/tetris/TetrisModule.js';
import { GameRegistry } from './portal/core/GameRegistry.js';
import { PortalApp } from './portal/core/PortalApp.js';
import { GameModalHost } from './portal/ui/GameModalHost.js';
import { LobbyView } from './portal/ui/LobbyView.js';
import { PresenceApiClient } from './presence/api/PresenceApiClient.js';
import { PresenceTracker } from './presence/core/PresenceTracker.js';
import { OnlineUsersWidget } from './presence/ui/OnlineUsersWidget.js';
import { StatsApiClient } from './stats/api/StatsApiClient.js';
import { StatsModal } from './stats/ui/StatsModal.js';
import { GoModule } from './games/go/GoModule.js';
import { ControlsSettingsModal } from './settings/ControlsSettingsModal.js';
import { KeybindingsStore } from './settings/KeybindingsStore.js';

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

async function bootstrap(): Promise<void> {
  new ScrollbarAutoHide().bind();
  const lobby = document.getElementById('portal-lobby');
  const modal = document.getElementById('game-modal');
  const modalTitle = document.getElementById('game-modal-title');
  const stage = document.getElementById('portal-stage');
  const closeBtn = document.getElementById('game-modal-close') as HTMLButtonElement | null;
  const authBar = document.getElementById('portal-auth-bar');
  if (!lobby || !modal || !modalTitle || !stage || !closeBtn) {
    return;
  }
  const api = new ApiClient();
  const authStore = new AuthSessionStore(api);
  const authModal = new AuthModal(authStore);
  const keybindingsStore = new KeybindingsStore(api);
  const controlsModal = new ControlsSettingsModal(keybindingsStore);
  const presenceTracker = new PresenceTracker(new PresenceApiClient(api));
  const pvpService = new ChessPvpService(authStore, api);
  let portalRef: PortalApp | null = null;
  new ChessPvpBanner(pvpService, matchId => {
    void portalRef?.openPvpChessMatch(matchId);
  });
  const presenceHost = createHeaderPresenceHost() ?? lobby;
  const onlineWidget = new OnlineUsersWidget(
    presenceHost,
    presenceTracker,
    pvpService,
    () => Number(authStore.getUser()?.userId ?? 0),
    matchId => {
      void portalRef?.openPvpChessMatch(matchId);
    }
  );
  const statsApi = new StatsApiClient(api);
  const chessSessionApi = new ChessSessionApiClient(api);
  const statsModal = new StatsModal(statsApi, authStore, chessSessionApi);
  await authStore.checkSession();
  if (authBar) {
    new AuthBarView(
      authBar,
      authStore,
      () => {
        void statsModal.open();
      },
      () => {
        controlsModal.open();
      }
    );
  }
  const registry = new GameRegistry();
  registry.register(new SnakeModule());
  registry.register(new TetrisModule());
  registry.register(new DungeonModule());
  registry.register(new ArrowsModule());
  registry.register(new ChessModule());
  registry.register(new GoModule());
  const lobbyView = new LobbyView(
    lobby,
    gameId => {
      void portalRef?.launchGame(gameId);
    },
    () => {
      const hasOpenOverlay = Boolean(
        document.querySelector(
          '.auth-modal-backdrop:not(.hidden), .stats-modal-backdrop:not(.hidden), .controls-modal-backdrop:not(.hidden)'
        )
      );
      return modal.classList.contains('hidden') && !hasOpenOverlay;
    },
    keybindingsStore
  );
  const modalHost = new GameModalHost(modal, modalTitle, stage, closeBtn, () => {
    portalRef?.handleModalClosed();
  });
  const portal = new PortalApp(
    registry,
    lobbyView,
    modalHost,
    authStore,
    authModal,
    statsApi,
    presenceTracker,
    onlineWidget,
    pvpService,
    keybindingsStore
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
