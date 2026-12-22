import { GameModule } from '../core/GameModule.js';

export class LobbyView {
  private container: HTMLElement;
  private onSelectGame: (gameId: string) => void;

  constructor(container: HTMLElement, onSelectGame: (gameId: string) => void) {
    this.container = container;
    this.onSelectGame = onSelectGame;
  }

  public render(modules: GameModule[]): void {
    this.container.innerHTML = '';
    modules.forEach(module => {
      const card = document.createElement('article');
      card.className = 'game-card';
      const icon = document.createElement('div');
      icon.className = 'game-card-icon';
      module.renderIcon(icon);
      const title = document.createElement('h2');
      title.className = 'game-card-title';
      title.textContent = module.title;
      card.append(icon, title);
      if (module.available) {
        card.addEventListener('click', () => this.onSelectGame(module.id));
      }
      this.container.appendChild(card);
    });
  }
}
