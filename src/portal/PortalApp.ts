import { AuthModal } from '../auth/AuthModal.js';
import { AuthService, AuthUser } from '../auth/AuthService.js';
import { ChessModule } from '../games/chess/ChessModule.js';
import { ChessPvpService } from '../games/chess/core/ChessPvpService.js';
import { OnlineUsersWidget } from '../presence/OnlineUsersWidget.js';
import { PresenceTracker } from '../presence/PresenceTracker.js';
import { StatsService } from '../stats/StatsService.js';
import { GameModule, GameRuntimeContext } from './GameModule.js';
import { GameRegistry } from './GameRegistry.js';

export class PortalApp {
  private registry: GameRegistry;
  private lobbyElement: HTMLElement;
  private modalElement: HTMLElement;
  private modalTitleElement: HTMLElement;
  private stageElement: HTMLElement;
  private closeButton: HTMLButtonElement;
  private authService: AuthService;
  private authModal: AuthModal;
  private statsService: StatsService;
  private presenceTracker: PresenceTracker;
  private onlineWidget: OnlineUsersWidget;
  private pvpService: ChessPvpService;
  private activeGame: GameModule | null = null;
  private pendingGameId: string | null = null;
  private pendingPvpMatchId: number | null = null;

  constructor(
    registry: GameRegistry,
    lobbyElement: HTMLElement,
    modalElement: HTMLElement,
    modalTitleElement: HTMLElement,
    stageElement: HTMLElement,
    closeButton: HTMLButtonElement,
    authService: AuthService,
    authModal: AuthModal,
    statsService: StatsService,
    presenceTracker: PresenceTracker,
    onlineWidget: OnlineUsersWidget,
    pvpService: ChessPvpService
  ) {
    this.registry = registry;
    this.lobbyElement = lobbyElement;
    this.modalElement = modalElement;
    this.modalTitleElement = modalTitleElement;
    this.stageElement = stageElement;
    this.closeButton = closeButton;
    this.authService = authService;
    this.authModal = authModal;
    this.statsService = statsService;
    this.presenceTracker = presenceTracker;
    this.onlineWidget = onlineWidget;
    this.pvpService = pvpService;
    this.closeButton.addEventListener('click', () => this.closeModal());
    this.modalElement.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.modalElement) {
        this.closeModal();
      }
    });
    window.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.activeGame) {
        this.closeModal();
      }
    });
    this.authService.subscribe((user: AuthUser | null) => {
      this.handleAuthStateChange(user);
    });
  }

  public init(): void {
    this.renderLobby();
    const initialId = window.location.hash.replace('#', '');
    if (!this.authService.getUser()) {
      if (initialId && this.registry.get(initialId)?.available) {
        this.pendingGameId = initialId;
      }
      this.closeModal();
      this.authModal.open('login', false);
      return;
    }
    this.authModal.close();
    if (initialId && this.registry.get(initialId)?.available) {
      void this.launchGame(initialId);
    } else {
      this.closeModal();
    }
  }

  public async openPvpChessMatch(matchId: number): Promise<void> {
    const chessModule = this.registry.get('chess');
    if (!chessModule) {
      return;
    }
    if (this.activeGame && this.activeGame.id === 'chess' && 'openPvpMatch' in chessModule) {
      (chessModule as ChessModule).openPvpMatch(matchId);
      return;
    }
    this.pendingPvpMatchId = matchId;
    await this.launchGame('chess');
  }

  public closeModal(): void {
    if (this.activeGame) {
      this.activeGame.unmount();
      this.activeGame = null;
    }
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.innerHTML = '';
    }
    document.body.classList.remove('in-game');
    this.stageElement.innerHTML = '';
    this.modalElement.classList.add('hidden');
    this.presenceTracker.setActivity('portal');
    void this.onlineWidget.refresh();
    history.replaceState(null, '', window.location.pathname);
  }

  public async launchGame(id: string): Promise<void> {
    const module = this.registry.get(id);
    if (!module || !module.available) {
      return;
    }
    if (!this.authService.getUser()) {
      this.pendingGameId = id;
      this.authModal.open('login', false);
      return;
    }
    if (this.activeGame) {
      this.activeGame.unmount();
    }
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.innerHTML = '';
    }
    const initialStats = await this.statsService.fetchStats(module.id);
    if (this.activeGame) {
      this.activeGame.unmount();
    }
    const matchToOpen = module.id === 'chess' ? this.pendingPvpMatchId : null;
    if (module.id === 'chess') {
      this.pendingPvpMatchId = null;
    }
    const context: GameRuntimeContext = {
      stats: initialStats,
      pvpService: this.pvpService,
      currentUserId: Number(this.authService.getUser()?.userId ?? 0),
      pendingPvpMatchId: matchToOpen,
      onGameOver: result =>
        this.statsService.submitScore({
          game_id: module.id,
          score: result.score,
          level: result.level,
          lines: result.lines
        })
    };
    this.activeGame = module;
    document.body.classList.add('in-game');
    this.modalTitleElement.textContent = module.title.toUpperCase();
    this.stageElement.innerHTML = '';
    this.modalElement.classList.remove('hidden');
    this.presenceTracker.setActivity(module.id);
    void this.onlineWidget.refresh();
    module.mount(this.stageElement, context);
    history.replaceState(null, '', `#${module.id}`);
  }

  private handleAuthStateChange(user: AuthUser | null): void {
    if (!user) {
      if (this.activeGame) {
        this.closeModal();
      }
      this.presenceTracker.stop();
      this.onlineWidget.stop();
      this.pvpService.stop();
      this.authModal.open('login', false);
      return;
    }
    this.authModal.close();
    this.presenceTracker.start('portal');
    this.onlineWidget.start();
    this.pvpService.start();
    if (this.pendingGameId) {
      const targetId = this.pendingGameId;
      this.pendingGameId = null;
      void this.launchGame(targetId);
    }
  }

  private renderLobby(): void {
    this.lobbyElement.innerHTML = '';
    this.registry.getAll().forEach(module => {
      const card = document.createElement('article');
      card.className = module.available ? 'game-card' : 'game-card game-card-soon';
      const icon = document.createElement('div');
      icon.className = 'game-card-icon';
      if (module.renderIcon) {
        module.renderIcon(icon);
      } else {
        icon.textContent = module.icon;
      }
      const title = document.createElement('h2');
      title.className = 'game-card-title';
      title.textContent = module.title;
      card.append(icon, title);
      if (module.available) {
        card.addEventListener('click', () => {
          void this.launchGame(module.id);
        });
      }
      this.lobbyElement.appendChild(card);
    });
  }
}
