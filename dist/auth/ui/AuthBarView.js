export class AuthBarView {
    constructor(container, authStore, onOpenStats) {
        this.container = container;
        this.authStore = authStore;
        this.onOpenStats = onOpenStats;
        this.authStore.subscribe(user => this.render(user));
    }
    render(user) {
        this.container.innerHTML = '';
        if (!user) {
            return;
        }
        const statsBtn = document.createElement('button');
        statsBtn.type = 'button';
        statsBtn.className = 'auth-btn';
        statsBtn.textContent = 'Статистика';
        statsBtn.addEventListener('click', () => this.onOpenStats());
        const badge = document.createElement('span');
        badge.className = 'auth-user-badge';
        badge.textContent = user.username;
        const logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'auth-btn auth-btn-danger';
        logoutBtn.textContent = 'Выйти';
        logoutBtn.addEventListener('click', () => {
            void this.authStore.logout();
        });
        this.container.append(statsBtn, badge, logoutBtn);
    }
}
//# sourceMappingURL=AuthBarView.js.map