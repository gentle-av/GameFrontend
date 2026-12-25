export class GoHistoryModal {
    constructor(parent, sessionApi, onSelectGame) {
        this.sessionApi = sessionApi;
        this.onSelectGame = onSelectGame;
        this.overlay = document.createElement('div');
        this.overlay.className = 'go-history-overlay hidden';
        this.overlay.addEventListener('click', (event) => {
            if (event.target === this.overlay) {
                this.close();
            }
        });
        const card = document.createElement('div');
        card.className = 'go-history-card';
        const header = document.createElement('div');
        header.className = 'go-history-header';
        const title = document.createElement('h3');
        title.className = 'go-history-title';
        title.textContent = 'История партий Го';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'go-btn';
        closeBtn.textContent = 'Закрыть';
        closeBtn.addEventListener('click', () => this.close());
        header.append(title, closeBtn);
        this.listElement = document.createElement('div');
        this.listElement.className = 'go-history-list';
        card.append(header, this.listElement);
        this.overlay.appendChild(card);
        parent.appendChild(this.overlay);
    }
    isOpen() {
        return !this.overlay.classList.contains('hidden');
    }
    close() {
        this.overlay.classList.add('hidden');
    }
    async open() {
        this.listElement.innerHTML = '';
        const loading = document.createElement('div');
        loading.className = 'go-history-empty';
        loading.textContent = 'Загрузка истории партий...';
        this.listElement.appendChild(loading);
        this.overlay.classList.remove('hidden');
        const games = await this.sessionApi.fetchHistory();
        this.listElement.innerHTML = '';
        if (games.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'go-history-empty';
            empty.textContent = 'Завершённых партий пока нет.';
            this.listElement.appendChild(empty);
            return;
        }
        games.forEach(item => {
            this.listElement.appendChild(this.createRow(item));
        });
    }
    createRow(item) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'go-history-item';
        const top = document.createElement('div');
        top.className = 'go-history-top';
        const badge = document.createElement('span');
        const isWin = !item.two_players && item.winner === item.player_color;
        const isLoss = !item.two_players &&
            (item.winner === 'black' || item.winner === 'white') &&
            item.winner !== item.player_color;
        badge.className = `go-history-badge ${isWin ? 'go-res-win' : isLoss ? 'go-res-loss' : 'go-res-neutral'}`;
        badge.textContent = this.formatOutcomeLabel(item);
        const meta = document.createElement('span');
        meta.className = 'go-history-meta';
        const modeLabel = item.two_players ? 'Вдвоём' : `GNU Go Ур. ${item.level}`;
        meta.textContent = `${item.board_size}×${item.board_size} • ${modeLabel} • ${item.moves_count} ход.`;
        const date = document.createElement('span');
        date.className = 'go-history-date';
        date.textContent = this.formatDate(item.updated_at || item.created_at);
        top.append(badge, meta, date);
        const sub = document.createElement('div');
        sub.className = 'go-history-sub';
        const scorePart = item.score_text ? `Счёт: ${item.score_text} • ` : '';
        sub.textContent = `${scorePart}Пленники: ⚫ ${item.black_captures} / ⚪ ${item.white_captures}`;
        row.append(top, sub);
        row.addEventListener('click', () => {
            row.disabled = true;
            void this.sessionApi.fetchSessionDetail(item.id).then(detail => {
                row.disabled = false;
                if (detail) {
                    this.close();
                    this.onSelectGame(detail);
                }
            });
        });
        return row;
    }
    formatOutcomeLabel(item) {
        if (item.winner === 'draw') {
            return 'Ничья';
        }
        if (item.two_players) {
            return item.winner === 'black' ? 'Победа ⚫' : item.winner === 'white' ? 'Победа ⚪' : 'Завершена';
        }
        if (item.winner === item.player_color) {
            return 'Победа';
        }
        if (item.winner === 'black' || item.winner === 'white') {
            return 'Поражение';
        }
        return 'Завершена';
    }
    formatDate(raw) {
        const parts = raw.split(' ');
        if (parts.length !== 2) {
            return raw;
        }
        const d = parts[0].split('-');
        const t = parts[1].split(':');
        if (d.length !== 3 || t.length < 2) {
            return raw;
        }
        return `${d[2]}.${d[1]} ${t[0]}:${t[1]}`;
    }
}
//# sourceMappingURL=GoHistoryModal.js.map