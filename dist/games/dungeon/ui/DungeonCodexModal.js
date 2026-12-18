import { EntityRenderer } from '../renderers/EntityRenderer.js';
export class DungeonCodexModal {
    constructor(parent, onToggle) {
        this.renderer = new EntityRenderer();
        this.onToggle = onToggle;
        this.overlay = this.buildOverlay();
        parent.appendChild(this.overlay);
    }
    open() {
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
    buildOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'dungeon-codex-overlay hidden';
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                this.close();
            }
        });
        const card = document.createElement('div');
        card.className = 'dungeon-codex-card';
        const header = document.createElement('div');
        header.className = 'dungeon-codex-header';
        const title = document.createElement('h3');
        title.className = 'dungeon-codex-title';
        title.textContent = 'Герой и бестиарий';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'dungeon-codex-close';
        closeBtn.textContent = 'В бой';
        closeBtn.addEventListener('click', () => this.close());
        header.append(title, closeBtn);
        const list = document.createElement('div');
        list.className = 'dungeon-codex-list';
        this.createEntries().forEach(entry => {
            if (entry.section) {
                const sec = document.createElement('div');
                sec.className = 'dungeon-codex-section';
                sec.textContent = entry.section;
                list.appendChild(sec);
            }
            list.appendChild(this.createEntryCard(entry));
        });
        card.append(header, list);
        overlay.appendChild(card);
        return overlay;
    }
    createEntryCard(entry) {
        const item = document.createElement('div');
        item.className = 'dungeon-codex-item';
        const canvas = document.createElement('canvas');
        canvas.className = 'dungeon-codex-icon';
        const dpr = window.devicePixelRatio || 1;
        const size = Math.round(44 * dpr);
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            entry.render(ctx, size);
        }
        const info = document.createElement('div');
        info.className = 'dungeon-codex-info';
        const name = document.createElement('strong');
        name.className = 'dungeon-codex-name';
        name.textContent = entry.name;
        const stats = document.createElement('span');
        stats.className = 'dungeon-codex-stats';
        stats.textContent = entry.stats;
        const desc = document.createElement('span');
        desc.className = 'dungeon-codex-desc';
        desc.textContent = entry.description;
        info.append(name, stats, desc);
        item.append(canvas, info);
        return item;
    }
    createEntries() {
        return [
            {
                section: 'Персонаж',
                name: 'Искатель приключений',
                stats: 'HP 20 • ⚔4 • 🛡1 • Факел 4.6',
                description: 'Атакует при шаге на врага. Пробел или тап по полю — пропуск хода.',
                render: (ctx, size) => {
                    this.renderer.renderPlayer(ctx, {
                        x: 0,
                        y: 0,
                        prevX: 0,
                        prevY: 0,
                        hp: 20,
                        maxHp: 20,
                        atk: 4,
                        def: 1,
                        hasKey: false,
                        facingX: 1
                    }, { x: 0, y: 0 }, size, 1.2, 0);
                }
            },
            {
                section: 'Противники (базовые статы)',
                name: 'Слизень',
                stats: 'Этаж 1+ • HP 5 • ⚔2 • 🛡0',
                description: 'Самый слабый враг. Медленный, блуждает случайно, убивается с 1 удара мечом.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'SLIME')
            },
            {
                name: 'Скелет',
                stats: 'Этаж 2+ • HP 8 • ⚔4 • 🛡1',
                description: 'Имеет броню и уверенно преследует героя при прямом зрительном контакте.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'SKELETON')
            },
            {
                name: 'Тёмный маг',
                stats: 'Этаж 3+ • HP 6 • ⚔4 • 🛡0',
                description: 'Стреляет магией по прямой на дистанции 2–3 клетки и отступает вблизи.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'MAGE')
            },
            {
                name: 'Призрак',
                stats: 'Этаж 4+ • HP 7 • ⚔4 • 🛡0',
                description: 'Проходит сквозь стены и игнорирует препятствия при преследовании.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'GHOST')
            },
            {
                name: 'Демон',
                stats: 'Этаж 5+ • HP 12 • ⚔5 • 🛡2',
                description: 'Опасный противник с высокой атакой и крепкой броней.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'DEMON')
            },
            {
                name: 'Хранитель этажа (Босс)',
                stats: 'Этаж 3+ • HP 18 • ⚔5 • 🛡2',
                description: 'Охраняет выход в глубоких подземельях. После победы роняет ключ от лестницы.',
                render: (ctx, size) => this.drawEnemyIcon(ctx, size, 'BOSS')
            },
            {
                section: 'Предметы',
                name: 'Ключ и снаряжение',
                stats: '🔑 Выход • 🧪 +7 HP • ⚔ +1 • 🛡 +1',
                description: 'Собери ключ, чтобы открыть лестницу вниз. Усиливай атаку и защиту по пути.',
                render: (ctx, size) => this.drawItemIcon(ctx, size, 'KEY')
            }
        ];
    }
    drawEnemyIcon(ctx, size, kind) {
        this.renderer.renderEnemy(ctx, {
            id: 1,
            kind,
            x: 0,
            y: 0,
            prevX: 0,
            prevY: 0,
            hp: 10,
            maxHp: 10,
            atk: 4,
            def: 1,
            scoreValue: 50,
            lungeX: 0,
            lungeY: 0
        }, size, 1, 1.2);
    }
    drawItemIcon(ctx, size, kind) {
        this.renderer.renderItem(ctx, { id: 1, kind, x: 0, y: 0 }, size, 1.2);
    }
}
//# sourceMappingURL=DungeonCodexModal.js.map