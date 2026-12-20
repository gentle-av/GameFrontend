export class PortalApp {
    constructor(registry, lobbyElement, modalElement, modalTitleElement, stageElement, closeButton, authService, authModal, statsService, presenceTracker, onlineWidget, pvpService) {
        this.activeGame = null;
        this.pendingGameId = null;
        this.pendingPvpMatchId = null;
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
        this.modalElement.addEventListener('click', (event) => {
            if (event.target === this.modalElement) {
                this.closeModal();
            }
        });
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && this.activeGame) {
                this.closeModal();
            }
        });
        this.authService.subscribe((user) => {
            this.handleAuthStateChange(user);
        });
    }
    init() {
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
        }
        else {
            this.closeModal();
        }
    }
    async openPvpChessMatch(matchId) {
        const chessModule = this.registry.get('chess');
        if (!chessModule) {
            return;
        }
        if (this.activeGame && this.activeGame.id === 'chess' && 'openPvpMatch' in chessModule) {
            chessModule.openPvpMatch(matchId);
            return;
        }
        this.pendingPvpMatchId = matchId;
        await this.launchGame('chess');
    }
    closeModal() {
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
    async launchGame(id) {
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
        const context = {
            stats: initialStats,
            pvpService: this.pvpService,
            currentUserId: Number(this.authService.getUser()?.userId ?? 0),
            pendingPvpMatchId: matchToOpen,
            onGameOver: result => this.statsService.submitScore({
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
    handleAuthStateChange(user) {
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
    renderLobby() {
        this.lobbyElement.innerHTML = '';
        this.registry.getAll().forEach(module => {
            const card = document.createElement('article');
            card.className = module.available ? 'game-card' : 'game-card game-card-soon';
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
//# sourceMappingURL=PortalApp.js.map