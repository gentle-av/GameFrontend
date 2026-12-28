import { GameModule } from '../core/GameModule.js';
import { KeybindingsStore } from '../../settings/KeybindingsStore.js';

export class LobbyView {
  private container: HTMLElement;
  private onSelectGame: (gameId: string) => void;
  private canHandleNavigation: () => boolean;
  private modules: GameModule[] = [];
  private cards: HTMLElement[] = [];
  private selectedIndex: number = -1;
  private keybindings?: KeybindingsStore;

  constructor(
    container: HTMLElement,
    onSelectGame: (gameId: string) => void,
    canHandleNavigation: () => boolean = () => true,
    keybindings?: KeybindingsStore
  ) {
    this.container = container;
    this.onSelectGame = onSelectGame;
    this.canHandleNavigation = canHandleNavigation;
    this.keybindings = keybindings;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event));
  }

  public render(modules: GameModule[]): void {
    this.container.innerHTML = '';
    this.modules = modules;
    this.cards = [];
    this.selectedIndex = -1;
    modules.forEach((module, index) => {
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
        card.addEventListener('click', () => {
          this.selectIndex(index);
          this.onSelectGame(module.id);
        });
      }
      this.cards.push(card);
      this.container.appendChild(card);
    });
  }

  public clearSelection(): void {
    this.selectIndex(-1);
  }

  private selectIndex(index: number): void {
    if (this.selectedIndex >= 0 && this.cards[this.selectedIndex]) {
      this.cards[this.selectedIndex].classList.remove('is-selected');
    }
    if (index < 0 || index >= this.cards.length) {
      this.selectedIndex = -1;
      return;
    }
    this.selectedIndex = index;
    const card = this.cards[this.selectedIndex];
    card.classList.add('is-selected');
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  private getColumnCount(): number {
    if (this.cards.length <= 1) {
      return 1;
    }
    const firstTop = this.cards[0].offsetTop;
    let cols = 0;
    for (const card of this.cards) {
      if (Math.abs(card.offsetTop - firstTop) <= 4) {
        cols += 1;
      } else {
        break;
      }
    }
    return Math.max(1, cols);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.canHandleNavigation() || this.cards.length === 0) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
    ) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.code === 'KeyG') {
      event.preventDefault();
      this.selectIndex(event.shiftKey ? this.cards.length - 1 : 0);
      return;
    }
    if (event.key === 'Escape' && this.selectedIndex >= 0) {
      event.preventDefault();
      this.clearSelection();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      if (this.selectedIndex >= 0) {
        const module = this.modules[this.selectedIndex];
        if (module?.available) {
          event.preventDefault();
          this.onSelectGame(module.id);
        }
      }
      return;
    }
    const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
    const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
    const upCode = this.keybindings?.getCode('global.up') ?? 'KeyK';
    const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
    const isMoveKey =
      event.code === leftCode ||
      event.code === downCode ||
      event.code === upCode ||
      event.code === rightCode;
    if (!isMoveKey) {
      return;
    }
    event.preventDefault();
    if (this.selectedIndex < 0) {
      this.selectIndex(0);
      return;
    }
    const cols = this.getColumnCount();
    const total = this.cards.length;
    let nextIndex = this.selectedIndex;
    if (event.code === rightCode) {
      nextIndex = Math.min(total - 1, this.selectedIndex + 1);
    } else if (event.code === leftCode) {
      nextIndex = Math.max(0, this.selectedIndex - 1);
    } else if (event.code === downCode) {
      if (this.selectedIndex + cols < total) {
        nextIndex = this.selectedIndex + cols;
      }
    } else if (event.code === upCode) {
      if (this.selectedIndex - cols >= 0) {
        nextIndex = this.selectedIndex - cols;
      }
    }
    this.selectIndex(nextIndex);
  }
}
