export class PortalApp {
    constructor(registry, lobbyView, modalHost, authStore, authModal, statsApi, presenceTracker, onlineWidget, pvpService, keybindingsStore) {
        this.pendingGameId = null;
        this.pendingPvpMatchId = null;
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
        this.authStore.subscribe((user) => {
            this.handleAuthStateChange(user);
        });
    }
    init() {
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
        }
        else {
            this.modalHost.close();
        }
    }
    async openPvpChessMatch(matchId) {
        const chessModule = this.registry.get('chess');
        if (!chessModule) {
            return;
        }
        const active = this.modalHost.getActiveGame();
        if (active && active.id === 'chess' && 'openPvpMatch' in chessModule) {
            chessModule.openPvpMatch(matchId);
            return;
        }
        this.pendingPvpMatchId = matchId;
        await this.launchGame('chess');
    }
    handleModalClosed() {
        this.presenceTracker.setActivity('portal');
        void this.onlineWidget.refresh();
        history.replaceState(null, '', window.location.pathname);
    }
    async launchGame(id) {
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
        const context = {
            stats: initialStats,
            keybindings: this.keybindingsStore,
            pvpService: this.pvpService,
            currentUserId: Number(this.authStore.getUser()?.userId ?? 0),
            pendingPvpMatchId: matchToOpen,
            onGameOver: result => this.statsApi.submitScore({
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
    handleAuthStateChange(user) {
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
//# sourceMappingURL=PortalApp.js.map