import { AuthSessionStore, AuthUser } from '../../auth/state/AuthSessionStore.js';
import { KeybindingsStore } from '../../settings/KeybindingsStore.js';
import { AuthModal } from '../../auth/ui/AuthModal.js';
import { ChessModule } from '../../games/chess/ChessModule.js';
import { ChessPvpService } from '../../games/chess/pvp/ChessPvpService.js';
import { PresenceTracker } from '../../presence/core/PresenceTracker.js';
import { OnlineUsersWidget } from '../../presence/ui/OnlineUsersWidget.js';
import { StatsApiClient } from '../../stats/api/StatsApiClient.js';
import { GameModalHost } from '../ui/GameModalHost.js';
import { LobbyView } from '../ui/LobbyView.js';
import { GameRuntimeContext } from './GameModule.js';
import { GameRegistry } from './GameRegistry.js';

export class PortalApp {
  private registry: GameRegistry;
  private lobbyView: LobbyView;
  private modalHost: GameModalHost;
  private authStore: AuthSessionStore;
  private authModal: AuthModal;
  private statsApi: StatsApiClient;
  private presenceTracker: PresenceTracker;
  private onlineWidget: OnlineUsersWidget;
  private pvpService: ChessPvpService;
  private pendingGameId: string | null = null;
  private pendingPvpMatchId: number | null = null;
  private keybindingsStore: KeybindingsStore;

  constructor(
    registry: GameRegistry,
    lobbyView: LobbyView,
    modalHost: GameModalHost,
    authStore: AuthSessionStore,
    authModal: AuthModal,
    statsApi: StatsApiClient,
    presenceTracker: PresenceTracker,
    onlineWidget: OnlineUsersWidget,
    pvpService: ChessPvpService,
    keybindingsStore: KeybindingsStore
  ) {
    this.registry = registry;
    this.lobbyView = lobbyView;
    this.modalHost = modalHost;
    this.authStore = authStore;
    this.authModal = authModal;
    this.statsApi = statsApi;
    this.presenceTracker = presenceTracker;
    this.onlineWidget = onlineWidget;
    this.pvpService = pvpService;
    this.keybindingsStore = keybindingsStore;
    this.authStore.subscribe((user: AuthUser | null) => {
      this.handleAuthStateChange(user);
    });
  }

  public init(): void {
    this.lobbyView.render(this.registry.getAll());
    const initialId = window.location.hash.replace('#', '');
    if (!this.authStore.getUser()) {
      if (initialId && this.registry.get(initialId)?.available) {
        this.pendingGameId = initialId;
      }
      this.modalHost.close();
      this.authModal.open('login', false);
      return;
    }
    this.authModal.close();
    if (initialId && this.registry.get(initialId)?.available) {
      void this.launchGame(initialId);
    } else {
      this.modalHost.close();
    }
  }

  public async openPvpChessMatch(matchId: number): Promise<void> {
    const chessModule = this.registry.get('chess');
    if (!chessModule) {
      return;
    }
    const active = this.modalHost.getActiveGame();
    if (active && active.id === 'chess' && 'openPvpMatch' in chessModule) {
      (chessModule as ChessModule).openPvpMatch(matchId);
      return;
    }
    this.pendingPvpMatchId = matchId;
    await this.launchGame('chess');
  }

  public handleModalClosed(): void {
    this.presenceTracker.setActivity('portal');
    void this.onlineWidget.refresh();
    history.replaceState(null, '', window.location.pathname);
  }

  public async launchGame(id: string): Promise<void> {
    const module = this.registry.get(id);
    if (!module || !module.available) {
      return;
    }
    if (!this.authStore.getUser()) {
      this.pendingGameId = id;
      this.authModal.open('login', false);
      return;
    }
    this.modalHost.unmountActive();
    const initialStats = await this.statsApi.fetchStats(module.id);
    const matchToOpen = module.id === 'chess' ? this.pendingPvpMatchId : null;
    if (module.id === 'chess') {
      this.pendingPvpMatchId = null;
    }
    const context: GameRuntimeContext = {
      stats: initialStats,
      keybindings: this.keybindingsStore,
      pvpService: this.pvpService,
      currentUserId: Number(this.authStore.getUser()?.userId ?? 0),
      pendingPvpMatchId: matchToOpen,
      onGameOver: result =>
        this.statsApi.submitScore({
          game_id: module.id,
          score: result.score,
          level: result.level,
          lines: result.lines
        })
    };
    this.presenceTracker.setActivity(module.id);
    void this.onlineWidget.refresh();
    this.modalHost.open(module, context);
    history.replaceState(null, '', `#${module.id}`);
  }

  private handleAuthStateChange(user: AuthUser | null): void {
    if (!user) {
      if (this.modalHost.getActiveGame()) {
        this.modalHost.close();
      }
      this.keybindingsStore.resetToDefaultsLocal();
      this.presenceTracker.stop();
      this.onlineWidget.stop();
      this.pvpService.stop();
      this.authModal.open('login', false);
      return;
    }
    this.authModal.close();
    void this.keybindingsStore.loadForUser();
    this.presenceTracker.start('portal');
    this.onlineWidget.start();
    this.pvpService.start();
    if (this.pendingGameId) {
      const targetId = this.pendingGameId;
      this.pendingGameId = null;
      void this.launchGame(targetId);
    }
  }
}
