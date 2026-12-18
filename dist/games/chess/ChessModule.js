import { GameHelpModal } from '../../portal/GameHelpModal.js';
import { ChessGame } from './ChessGame.js';
import { CHESS_PALETTES } from './core/ChessTheme.js';
import { ChessPieceRenderer } from './renderers/ChessPieceRenderer.js';
export class ChessModule {
    constructor() {
        this.id = 'chess';
        this.title = 'Шахматы';
        this.description = '';
        this.icon = '';
        this.available = true;
        this.game = null;
        this.helpModal = null;
    }
    renderIcon(container) {
        const canvas = document.createElement('canvas');
        canvas.className = 'game-card-icon-canvas';
        const dpr = window.devicePixelRatio || 1;
        const size = Math.round(128 * dpr);
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const palette = CHESS_PALETTES[0];
            const cell = size / 2;
            for (let r = 0; r < 2; r++) {
                for (let c = 0; c < 2; c++) {
                    ctx.fillStyle = (r + c) % 2 === 0 ? '#6e5c4d' : '#352e29';
                    ctx.fillRect(c * cell, r * cell, cell, cell);
                }
            }
            const pieceRenderer = new ChessPieceRenderer();
            pieceRenderer.render(ctx, { color: 'b', type: 'k' }, cell * 0.54, cell * 0.54, cell * 0.92, palette);
            pieceRenderer.render(ctx, { color: 'w', type: 'n' }, cell * 1.46, cell * 1.46, cell * 0.92, palette);
        }
        container.appendChild(canvas);
    }
    mount(container, context) {
        const initialUnlocked = Math.min(20, Math.max(1, context?.stats?.user.best_level ?? 1));
        const app = document.createElement('div');
        app.className = 'chess-app';
        const controls = document.createElement('div');
        controls.className = 'chess-controls';
        const levelSelect = document.createElement('select');
        levelSelect.className = 'chess-select';
        levelSelect.setAttribute('aria-label', 'Уровень соперника');
        const colorBtn = document.createElement('button');
        colorBtn.type = 'button';
        colorBtn.className = 'chess-btn';
        const newGameBtn = document.createElement('button');
        newGameBtn.type = 'button';
        newGameBtn.className = 'chess-btn chess-btn-primary';
        newGameBtn.textContent = 'Новая партия';
        controls.append(levelSelect, colorBtn, newGameBtn);
        const hud = document.createElement('div');
        hud.className = 'chess-hud';
        const eloEl = this.createStatBox(hud, 'Рейтинг / Движок');
        const statusEl = this.createStatBox(hud, 'Статус');
        const bestLevelEl = this.createStatBox(hud, 'Прогресс');
        const boardWrap = document.createElement('div');
        boardWrap.className = 'chess-board-wrap';
        const canvas = document.createElement('canvas');
        canvas.className = 'chess-canvas';
        const promoOverlay = this.buildPromotionOverlay();
        boardWrap.append(canvas, promoOverlay);
        app.append(controls, hud, boardWrap);
        container.appendChild(app);
        this.game = new ChessGame({
            canvas,
            levelSelect,
            colorButton: colorBtn,
            eloElement: eloEl,
            statusElement: statusEl,
            bestLevelElement: bestLevelEl,
            promotionOverlay: promoOverlay,
            newGameButton: newGameBtn
        }, initialUnlocked, (score, unlockedLevel, movesCount) => {
            if (context) {
                void context
                    .onGameOver({ score, level: unlockedLevel, lines: movesCount })
                    .then(updated => {
                    if (updated && this.game) {
                        this.game.setUnlockedLevel(updated.user.best_level);
                    }
                });
            }
        });
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'О режиме прокачки';
        infoBtn.setAttribute('aria-label', 'О режиме прокачки');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Шахматы: Прокачка', this.createHelpEntries(), isOpen => {
            this.game?.setPaused(isOpen);
            infoBtn.classList.toggle('active', isOpen);
        });
        infoBtn.addEventListener('click', () => {
            if (this.helpModal?.isOpen()) {
                this.helpModal.close();
            }
            else {
                this.helpModal?.open();
            }
        });
        const extraActions = document.getElementById('game-modal-extra-actions');
        if (extraActions) {
            extraActions.appendChild(infoBtn);
        }
        this.game.startNewMatch();
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        this.helpModal = null;
    }
    createStatBox(parent, label) {
        const box = document.createElement('div');
        box.className = 'chess-stat';
        const title = document.createElement('span');
        title.className = 'chess-stat-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'chess-stat-value';
        value.textContent = '—';
        box.append(title, value);
        parent.appendChild(box);
        return value;
    }
    buildPromotionOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'chess-promo-overlay hidden';
        const card = document.createElement('div');
        card.className = 'chess-promo-card';
        const items = [
            { code: 'q', label: 'Ферзь' },
            { code: 'r', label: 'Ладья' },
            { code: 'b', label: 'Слон' },
            { code: 'n', label: 'Конь' }
        ];
        items.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chess-promo-btn';
            btn.dataset.promo = item.code;
            btn.textContent = item.label;
            card.appendChild(btn);
        });
        overlay.appendChild(card);
        return overlay;
    }
    createHelpEntries() {
        const pieceRenderer = new ChessPieceRenderer();
        const palette = CHESS_PALETTES[0];
        return [
            {
                section: 'Система прокачки',
                name: '20 ступеней рейтинга',
                stats: 'Уровни 1–8: Fairy-Stockfish • 9–20: Stockfish',
                description: 'Победа на максимальном открытом уровне разблокирует следующего соперника и сохраняется в профиле.',
                render: (ctx, size) => {
                    pieceRenderer.render(ctx, { color: 'w', type: 'k' }, size / 2, size / 2, size * 0.9, palette);
                }
            },
            {
                section: 'Управление',
                name: 'Ходы и специальные правила',
                stats: 'Клик по фигуре -> клик по клетке',
                description: 'Поддерживаются рокировка, взятие на проходе, превращение пешки и игра белыми или чёрными.',
                render: (ctx, size) => {
                    pieceRenderer.render(ctx, { color: 'b', type: 'q' }, size / 2, size / 2, size * 0.9, palette);
                }
            }
        ];
    }
}
//# sourceMappingURL=ChessModule.js.map