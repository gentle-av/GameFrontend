import { GameModule, GameRuntimeContext } from '../core/GameModule.js';

export class GameModalHost {
  private modalElement: HTMLElement;
  private modalTitleElement: HTMLElement;
  private stageElement: HTMLElement;
  private closeButton: HTMLButtonElement;
  private activeGame: GameModule | null = null;
  private onAfterClose: () => void;

  constructor(
    modalElement: HTMLElement,
    modalTitleElement: HTMLElement,
    stageElement: HTMLElement,
    closeButton: HTMLButtonElement,
    onAfterClose: () => void
  ) {
    this.modalElement = modalElement;
    this.modalTitleElement = modalTitleElement;
    this.stageElement = stageElement;
    this.closeButton = closeButton;
    this.onAfterClose = onAfterClose;
    this.closeButton.addEventListener('click', () => this.close());
    this.modalElement.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.modalElement) {
        this.close();
      }
    });
    window.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.activeGame) {
        this.close();
      }
    });
  }

  public getActiveGame(): GameModule | null {
    return this.activeGame;
  }

  public clearExtraActions(): void {
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.innerHTML = '';
    }
  }

  public unmountActive(): void {
    if (this.activeGame) {
      this.activeGame.unmount();
      this.activeGame = null;
    }
    this.clearExtraActions();
  }

  public open(module: GameModule, context: GameRuntimeContext): void {
    this.unmountActive();
    this.activeGame = module;
    document.body.classList.add('in-game');
    this.modalTitleElement.textContent = module.title.toUpperCase();
    this.stageElement.innerHTML = '';
    this.modalElement.classList.remove('hidden');
    module.mount(this.stageElement, context);
  }

  public close(): void {
    this.unmountActive();
    document.body.classList.remove('in-game');
    this.stageElement.innerHTML = '';
    this.modalElement.classList.add('hidden');
    this.onAfterClose();
  }
}
