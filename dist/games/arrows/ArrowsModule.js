import { GameHelpModal } from '../../portal/GameHelpModal.js';
import { ArrowsGame } from './ArrowsGame.js';
import { ARROW_PALETTES } from './core/ArrowGenerator.js';
import { ArrowEntityRenderer } from './renderers/ArrowEntityRenderer.js';
import { ArrowsBoardRenderer } from './renderers/ArrowsBoardRenderer.js';
export class ArrowsModule {
    constructor() {
        this.id = 'arrows';
        this.title = 'Стрелки';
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
        const gridCount = 6;
        const cellSize = Math.round((128 * dpr) / gridCount);
        const size = cellSize * gridCount;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const boardRenderer = new ArrowsBoardRenderer();
            boardRenderer.render(ctx, size, gridCount, cellSize, 1);
            const arrowRenderer = new ArrowEntityRenderer();
            const samples = [
                {
                    id: 1,
                    cells: [
                        { x: 4, y: 1 },
                        { x: 3, y: 1 },
                        { x: 2, y: 1 },
                        { x: 2, y: 2 }
                    ],
                    headDir: 'RIGHT',
                    tailDir: 'DOWN',
                    mechanic: 'NORMAL',
                    palette: ARROW_PALETTES[0],
                    frozenHits: 0,
                    state: 'IDLE',
                    escapeDir: 'RIGHT',
                    escapeDistance: 8,
                    escapeProgress: 0,
                    blockedProgress: 0,
                    blockedMaxSteps: 0,
                    blockedHitPoint: null
                },
                {
                    id: 2,
                    cells: [
                        { x: 1, y: 4 },
                        { x: 1, y: 3 },
                        { x: 2, y: 3 },
                        { x: 3, y: 3 },
                        { x: 3, y: 4 }
                    ],
                    headDir: 'DOWN',
                    tailDir: 'DOWN',
                    mechanic: 'DOUBLE',
                    palette: ARROW_PALETTES[1],
                    frozenHits: 0,
                    state: 'IDLE',
                    escapeDir: 'DOWN',
                    escapeDistance: 8,
                    escapeProgress: 0,
                    blockedProgress: 0,
                    blockedMaxSteps: 0,
                    blockedHitPoint: null
                }
            ];
            samples.forEach(item => {
                arrowRenderer.render(ctx, item, item.cells, cellSize, 1.1, 0);
            });
        }
        container.appendChild(canvas);
    }
    mount(container, context) {
        const initialBest = context?.stats?.user.best_score ?? 0;
        const app = document.createElement('div');
        app.className = 'arrows-app';
        const hud = document.createElement('div');
        hud.className = 'arrows-hud';
        const livesEl = this.createStatBox(hud, 'Жизни');
        const levelEl = this.createStatBox(hud, 'Уровень');
        const scoreEl = this.createStatBox(hud, 'Счёт');
        const bestEl = this.createStatBox(hud, 'Рекорд');
        bestEl.textContent = initialBest.toString();
        const gameArea = document.createElement('div');
        gameArea.className = 'arrows-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'arrows-canvas';
        gameArea.appendChild(canvas);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'arrows-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(hud, gameArea, restartBtn);
        container.appendChild(app);
        this.game = new ArrowsGame(canvas, livesEl, levelEl, scoreEl, bestEl, restartBtn, initialBest, (score, level, lines) => {
            if (context) {
                void context.onGameOver({ score, level, lines }).then(updated => {
                    if (updated && this.game) {
                        this.game.setBestScore(updated.user.best_score);
                    }
                });
            }
        });
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Правила игры';
        infoBtn.setAttribute('aria-label', 'Правила игры');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Правила: Стрелки', this.createHelpEntries(), isOpen => {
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
        this.game.start();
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
        box.className = 'arrows-stat';
        const title = document.createElement('span');
        title.className = 'arrows-stat-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'arrows-stat-value';
        value.textContent = '0';
        box.append(title, value);
        parent.appendChild(box);
        return value;
    }
    createHelpEntries() {
        const renderer = new ArrowEntityRenderer();
        const renderPreview = (ctx, size, mechanic, paletteIdx) => {
            const cell = size / 3;
            const sample = {
                id: 1,
                cells: [
                    { x: 2, y: 1 },
                    { x: 1, y: 1 },
                    { x: 0, y: 1 }
                ],
                headDir: 'RIGHT',
                tailDir: 'LEFT',
                mechanic,
                palette: ARROW_PALETTES[paletteIdx],
                frozenHits: mechanic === 'FROZEN' ? 1 : 0,
                state: 'IDLE',
                escapeDir: 'RIGHT',
                escapeDistance: 5,
                escapeProgress: 0,
                blockedProgress: 0,
                blockedMaxSteps: 0,
                blockedHitPoint: null
            };
            renderer.render(ctx, sample, sample.cells, cell, 1, 0);
        };
        return [
            {
                section: 'Базовые правила',
                name: 'Вывод стрелок',
                stats: 'Клик / тап • 3 жизни на уровень',
                description: 'Нажимай на стрелки со свободным путём перед головой. Столкновение отнимает жизнь.',
                render: (ctx, size) => renderPreview(ctx, size, 'NORMAL', 0)
            },
            {
                section: 'Усложнённые механики',
                name: 'Двуглавые стрелки',
                stats: 'Появляются с 2 уровня',
                description: 'Имеют наконечники с обоих концов — нажимай ближе к той стороне, куда хочешь её запустить.',
                render: (ctx, size) => renderPreview(ctx, size, 'DOUBLE', 1)
            },
            {
                name: 'Замки и ключи',
                stats: 'Появляются с 3 уровня',
                description: 'Стрелка с замком заблокирована, пока не выведешь с поля стрелку-ключ того же цвета.',
                render: (ctx, size) => renderPreview(ctx, size, 'LOCKED', 0)
            },
            {
                name: 'Ледяная броня',
                stats: 'Появляется с 4 уровня',
                description: 'Требует двух нажатий: первое раскалывает лёд при свободном пути, второе выводит стрелку.',
                render: (ctx, size) => renderPreview(ctx, size, 'FROZEN', 2)
            }
        ];
    }
}
//# sourceMappingURL=ArrowsModule.js.map