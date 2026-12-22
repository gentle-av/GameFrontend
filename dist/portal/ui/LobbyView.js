export class LobbyView {
    constructor(container, onSelectGame) {
        this.container = container;
        this.onSelectGame = onSelectGame;
    }
    render(modules) {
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
//# sourceMappingURL=LobbyView.js.map