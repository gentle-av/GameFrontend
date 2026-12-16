export class PortalApp {
    constructor(registry, lobbyElement, stageElement, titleElement, homeButton) {
        this.activeGame = null;
        this.registry = registry;
        this.lobbyElement = lobbyElement;
        this.stageElement = stageElement;
        this.titleElement = titleElement;
        this.homeButton = homeButton;
        this.homeButton.addEventListener('click', () => this.showLobby());
    }
    init() {
        this.renderLobby();
        const initialId = window.location.hash.replace('#', '');
        if (initialId && this.registry.get(initialId)?.available) {
            this.launchGame(initialId);
        }
        else {
            this.showLobby();
        }
    }
    showLobby() {
        if (this.activeGame) {
            this.activeGame.unmount();
            this.activeGame = null;
        }
        document.body.classList.remove('in-game');
        this.stageElement.innerHTML = '';
        this.stageElement.classList.add('hidden');
        this.lobbyElement.classList.remove('hidden');
        this.homeButton.classList.add('hidden');
        this.titleElement.textContent = 'ИГРОВОЙ ПОРТАЛ';
        history.replaceState(null, '', window.location.pathname);
    }
    launchGame(id) {
        const module = this.registry.get(id);
        if (!module || !module.available) {
            return;
        }
        if (this.activeGame) {
            this.activeGame.unmount();
        }
        this.activeGame = module;
        document.body.classList.add('in-game');
        this.lobbyElement.classList.add('hidden');
        this.stageElement.classList.remove('hidden');
        this.homeButton.classList.remove('hidden');
        this.titleElement.textContent = module.title.toUpperCase();
        this.stageElement.innerHTML = '';
        module.mount(this.stageElement);
        history.replaceState(null, '', `#${module.id}`);
    }
    renderLobby() {
        this.lobbyElement.innerHTML = '';
        this.registry.getAll().forEach(module => {
            const card = document.createElement('article');
            card.className = module.available ? 'game-card' : 'game-card game-card-soon';
            const header = document.createElement('div');
            header.className = 'game-card-header';
            const icon = document.createElement('div');
            icon.className = 'game-card-icon';
            if (module.renderIcon) {
                module.renderIcon(icon);
            }
            else {
                icon.textContent = module.icon;
            }
            const title = document.createElement('h2');
            title.className = 'game-card-title';
            title.textContent = module.title;
            header.append(icon, title);
            const desc = document.createElement('p');
            desc.className = 'game-card-desc';
            desc.textContent = module.description;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'game-card-play';
            btn.textContent = module.available ? 'Играть' : 'Скоро';
            btn.disabled = !module.available;
            if (module.available) {
                btn.addEventListener('click', () => this.launchGame(module.id));
            }
            card.append(header, desc, btn);
            this.lobbyElement.appendChild(card);
        });
    }
}
//# sourceMappingURL=PortalApp.js.map