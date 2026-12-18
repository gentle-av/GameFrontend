import { GameModule } from './GameModule.js';
import { GameRegistry } from './GameRegistry.js';

export class PortalApp {
  private registry: GameRegistry;
  private lobbyElement: HTMLElement;
  private modalElement: HTMLElement;
  private modalTitleElement: HTMLElement;
  private stageElement: HTMLElement;
  private closeButton: HTMLButtonElement;
  private activeGame: GameModule | null = null;

  constructor(
    registry: GameRegistry,
    lobbyElement: HTMLElement,
    modalElement: HTMLElement,
    modalTitleElement: HTMLElement,
    stageElement: HTMLElement,
    closeButton: HTMLButtonElement
  ) {
    this.registry = registry;
    this.lobbyElement = lobbyElement;
    this.modalElement = modalElement;
    this.modalTitleElement = modalTitleElement;
    this.stageElement = stageElement;
    this.closeButton = closeButton;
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
  }

  public init(): void {
    this.renderLobby();
    const initialId = window.location.hash.replace('#', '');
    if (initialId && this.registry.get(initialId)?.available) {
      this.launchGame(initialId);
    } else {
      this.closeModal();
    }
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
    history.replaceState(null, '', window.location.pathname);
  }

  public launchGame(id: string): void {
    const module = this.registry.get(id);
    if (!module || !module.available) {
      return;
    }
    if (this.activeGame) {
      this.activeGame.unmount();
    }
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.innerHTML = '';
    }
    this.activeGame = module;
    document.body.classList.add('in-game');
    this.modalTitleElement.textContent = module.title.toUpperCase();
    this.stageElement.innerHTML = '';
    this.modalElement.classList.remove('hidden');
    module.mount(this.stageElement);
    history.replaceState(null, '', `#${module.id}`);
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
        card.addEventListener('click', () => this.launchGame(module.id));
      }
      this.lobbyElement.appendChild(card);
    });
  }
}
