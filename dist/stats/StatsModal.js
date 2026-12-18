export class StatsModal {
    constructor(statsService, authService) {
        this.viewMode = 'leaderboard';
        this.selectedGameId = 'snake';
        this.cachedData = null;
        this.statsService = statsService;
        this.authService = authService;
        this.backdrop = document.createElement('div');
        this.backdrop.className = 'stats-modal-backdrop hidden';
        this.backdrop.addEventListener('click', (event) => {
            if (event.target === this.backdrop) {
                this.close();
            }
        });
        const card = document.createElement('div');
        card.className = 'stats-modal-card';
        const header = document.createElement('div');
        header.className = 'stats-modal-header';
        const title = document.createElement('h3');
        title.className = 'stats-modal-title';
        title.textContent = 'Статистика и рекорды';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'game-modal-close';
        closeBtn.textContent = '✕';
        closeBtn.addEventListener('click', () => this.close());
        header.append(title, closeBtn);
        this.contentContainer = document.createElement('div');
        this.contentContainer.className = 'auth-form';
        card.append(header, this.contentContainer);
        this.backdrop.appendChild(card);
        document.body.appendChild(this.backdrop);
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !this.backdrop.classList.contains('hidden')) {
                this.close();
            }
        });
    }
    async open() {
        this.contentContainer.innerHTML = '';
        const loading = document.createElement('div');
        loading.className = 'stats-empty';
        loading.textContent = 'Загрузка...';
        this.contentContainer.appendChild(loading);
        this.backdrop.classList.remove('hidden');
        this.cachedData = await this.statsService.fetchAllStats();
        this.render();
    }
    close() {
        this.backdrop.classList.add('hidden');
    }
    render() {
        this.contentContainer.innerHTML = '';
        if (!this.cachedData) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = 'Не удалось загрузить статистику';
            this.contentContainer.appendChild(empty);
            return;
        }
        const personalHeader = document.createElement('div');
        personalHeader.className = 'stats-section-title';
        personalHeader.textContent = 'Личные рекорды';
        const summaryGrid = document.createElement('div');
        summaryGrid.className = 'stats-summary-grid';
        this.cachedData.games.forEach(game => {
            const box = document.createElement('div');
            box.className = 'stats-game-box';
            const title = document.createElement('div');
            title.className = 'stats-game-title';
            title.textContent = game.title ?? game.game_id;
            const scoreRow = this.createStatLine('Лучший счёт', game.best_score.toString());
            const levelLabel = game.game_id === 'dungeon' ? 'Макс. этаж' : 'Макс. уровень';
            const levelRow = this.createStatLine(levelLabel, game.best_level.toString());
            const gamesRow = this.createStatLine('Сыграно игр', game.games_played.toString());
            box.append(title, scoreRow, levelRow, gamesRow);
            if (game.game_id === 'tetris') {
                box.appendChild(this.createStatLine('Макс. линий', game.best_lines.toString()));
            }
            summaryGrid.appendChild(box);
        });
        const modeTabs = document.createElement('div');
        modeTabs.className = 'stats-view-tabs';
        const boardTab = document.createElement('button');
        boardTab.type = 'button';
        boardTab.className = this.viewMode === 'leaderboard' ? 'stats-tab active' : 'stats-tab';
        boardTab.textContent = 'Таблица лидеров';
        boardTab.addEventListener('click', () => {
            this.viewMode = 'leaderboard';
            this.render();
        });
        const historyTab = document.createElement('button');
        historyTab.type = 'button';
        historyTab.className = this.viewMode === 'history' ? 'stats-tab active' : 'stats-tab';
        historyTab.textContent = 'История игр';
        historyTab.addEventListener('click', () => {
            this.viewMode = 'history';
            this.render();
        });
        modeTabs.append(boardTab, historyTab);
        this.contentContainer.append(personalHeader, summaryGrid, modeTabs);
        if (this.viewMode === 'leaderboard') {
            const gameTabs = document.createElement('div');
            gameTabs.className = 'stats-tabs';
            this.cachedData.games.forEach(game => {
                const tab = document.createElement('button');
                tab.type = 'button';
                tab.className = game.game_id === this.selectedGameId ? 'stats-tab active' : 'stats-tab';
                tab.textContent = game.title ?? game.game_id;
                tab.addEventListener('click', () => {
                    this.selectedGameId = game.game_id;
                    this.render();
                });
                gameTabs.appendChild(tab);
            });
            this.contentContainer.append(gameTabs, this.buildLeaderboardTable(this.selectedGameId));
        }
        else {
            this.contentContainer.append(this.buildHistoryTable());
        }
    }
    createStatLine(label, value) {
        const row = document.createElement('div');
        row.className = 'stats-game-row';
        const name = document.createElement('span');
        name.textContent = label;
        const val = document.createElement('strong');
        val.textContent = value;
        row.append(name, val);
        return row;
    }
    buildLeaderboardTable(gameId) {
        const entries = this.cachedData?.leaderboards[gameId] ?? [];
        if (entries.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = 'Пока нет записей в таблице лидеров';
            return empty;
        }
        const currentUsername = this.authService.getUser()?.username ?? '';
        const table = document.createElement('table');
        table.className = 'stats-table';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const thRank = document.createElement('th');
        thRank.textContent = '#';
        const thUser = document.createElement('th');
        thUser.textContent = 'Игрок';
        const thScore = document.createElement('th');
        thScore.className = 'stats-num';
        thScore.textContent = 'Счёт';
        const thLevel = document.createElement('th');
        thLevel.className = 'stats-num';
        thLevel.textContent = gameId === 'dungeon' ? 'Этаж' : 'Уровень';
        headRow.append(thRank, thUser, thScore, thLevel);
        thead.appendChild(headRow);
        const tbody = document.createElement('tbody');
        entries.forEach((entry, index) => {
            const tr = document.createElement('tr');
            if (entry.username === currentUsername) {
                tr.className = 'stats-row-me';
            }
            const tdRank = document.createElement('td');
            tdRank.textContent = (index + 1).toString();
            const tdUser = document.createElement('td');
            tdUser.textContent = entry.username;
            const tdScore = document.createElement('td');
            tdScore.className = 'stats-num';
            tdScore.textContent = entry.score.toString();
            const tdLevel = document.createElement('td');
            tdLevel.className = 'stats-num';
            tdLevel.textContent = entry.level.toString();
            tr.append(tdRank, tdUser, tdScore, tdLevel);
            tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        return table;
    }
    buildHistoryTable() {
        const history = this.cachedData?.history ?? [];
        if (history.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = 'История партий пока пуста';
            return empty;
        }
        const table = document.createElement('table');
        table.className = 'stats-table';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const thGame = document.createElement('th');
        thGame.textContent = 'Игра';
        const thScore = document.createElement('th');
        thScore.className = 'stats-num';
        thScore.textContent = 'Счёт';
        const thLevel = document.createElement('th');
        thLevel.className = 'stats-num';
        thLevel.textContent = 'Ур. / Этаж';
        const thDate = document.createElement('th');
        thDate.className = 'stats-num';
        thDate.textContent = 'Дата';
        headRow.append(thGame, thScore, thLevel, thDate);
        thead.appendChild(headRow);
        const tbody = document.createElement('tbody');
        history.forEach(item => {
            const tr = document.createElement('tr');
            const tdGame = document.createElement('td');
            tdGame.textContent = item.title;
            const tdScore = document.createElement('td');
            tdScore.className = 'stats-num';
            tdScore.textContent = item.score.toString();
            const tdLevel = document.createElement('td');
            tdLevel.className = 'stats-num';
            tdLevel.textContent =
                item.game_id === 'tetris' && item.lines > 0
                    ? `${item.level} (${item.lines} л.)`
                    : item.level.toString();
            const tdDate = document.createElement('td');
            tdDate.className = 'stats-num stats-date';
            tdDate.textContent = this.formatPlayedAt(item.played_at);
            tr.append(tdGame, tdScore, tdLevel, tdDate);
            tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        return table;
    }
    formatPlayedAt(raw) {
        const parts = raw.split(' ');
        if (parts.length !== 2) {
            return raw;
        }
        const dateParts = parts[0].split('-');
        const timeParts = parts[1].split(':');
        if (dateParts.length !== 3 || timeParts.length < 2) {
            return raw;
        }
        return `${dateParts[2]}.${dateParts[1]} ${timeParts[0]}:${timeParts[1]}`;
    }
}
//# sourceMappingURL=StatsModal.js.map