export class DungeonLogModal {
    constructor(parent, onToggle) {
        this.onToggle = onToggle;
        this.overlay = document.createElement('div');
        this.overlay.className = 'dungeon-log-overlay hidden';
        this.overlay.addEventListener('click', (event) => {
            if (event.target === this.overlay) {
                this.close();
            }
        });
        const card = document.createElement('div');
        card.className = 'dungeon-log-card';
        const header = document.createElement('div');
        header.className = 'dungeon-log-header';
        const title = document.createElement('h3');
        title.className = 'dungeon-log-title';
        title.textContent = 'Журнал событий и подсказок';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'game-help-close';
        closeBtn.textContent = 'В игру';
        closeBtn.addEventListener('click', () => this.close());
        header.append(title, closeBtn);
        this.listElement = document.createElement('div');
        this.listElement.className = 'dungeon-log-list';
        card.append(header, this.listElement);
        this.overlay.appendChild(card);
        parent.appendChild(this.overlay);
    }
    open(entries) {
        this.renderEntries(entries);
        this.overlay.classList.remove('hidden');
        this.onToggle(true);
    }
    close() {
        this.overlay.classList.add('hidden');
        this.onToggle(false);
    }
    isOpen() {
        return !this.overlay.classList.contains('hidden');
    }
    renderEntries(entries) {
        this.listElement.innerHTML = '';
        if (entries.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'dungeon-log-empty';
            empty.textContent = 'Сообщений и подсказок пока не было.';
            this.listElement.appendChild(empty);
            return;
        }
        for (let i = entries.length - 1; i >= 0; i--) {
            const entry = entries[i];
            const row = document.createElement('div');
            row.className = 'dungeon-log-entry';
            const meta = document.createElement('span');
            meta.className = 'dungeon-log-meta';
            meta.textContent = `Эт.${entry.floor} • Ход ${entry.turn}`;
            const text = document.createElement('span');
            text.className = 'dungeon-log-text';
            text.style.color = entry.color;
            text.textContent = entry.text;
            row.append(meta, text);
            this.listElement.appendChild(row);
        }
    }
}
//# sourceMappingURL=DungeonLogModal.js.map