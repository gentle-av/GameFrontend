import { BaseGameModule } from '../../portal/core/BaseGameModule.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { ArrowsGame } from './ArrowsGame.js';
import { ARROW_PALETTES } from './generation/ArrowsGenerator.js';
import { ArrowBodyRenderer } from './renderers/ArrowBodyRenderer.js';
import { ArrowsBoardRenderer } from './renderers/ArrowsBoardRenderer.js';
import { PortalRenderer } from './renderers/PortalRenderer.js';
export class ArrowsModule extends BaseGameModule {
    constructor() {
        super(...arguments);
        this.id = 'arrows';
        this.title = 'Стрелки';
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
            const arrowRenderer = new ArrowBodyRenderer();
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
                    mechanic: 'NORMAL',
                    palette: ARROW_PALETTES[0],
                    state: 'IDLE',
                    escapeDir: 'RIGHT',
                    escapeWaypoints: [],
                    escapeDistance: 8,
                    escapeProgress: 0,
                    blockedProgress: 0,
                    blockedMaxSteps: 0,
                    blockedWaypoints: [],
                    blockedHitPoint: null,
                    slideWaypoints: [],
                    slideDistance: 0,
                    slideProgress: 0,
                    slideTargetCells: []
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
                    mechanic: 'NORMAL',
                    palette: ARROW_PALETTES[1],
                    state: 'IDLE',
                    escapeDir: 'DOWN',
                    escapeWaypoints: [],
                    escapeDistance: 8,
                    escapeProgress: 0,
                    blockedProgress: 0,
                    blockedMaxSteps: 0,
                    blockedWaypoints: [],
                    blockedHitPoint: null,
                    slideWaypoints: [],
                    slideDistance: 0,
                    slideProgress: 0,
                    slideTargetCells: []
                }
            ];
            samples.forEach(item => {
                arrowRenderer.render(ctx, item, [item.cells], cellSize, 1.1, 0);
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
        const livesEl = this.createStatBox(hud, 'Жизни').value;
        const levelEl = this.createStatBox(hud, 'Уровень').value;
        const timerStat = this.createStatBox(hud, 'Время');
        timerStat.box.classList.add('hidden');
        const scoreEl = this.createStatBox(hud, 'Счёт').value;
        const bestEl = this.createStatBox(hud, 'Рекорд').value;
        bestEl.textContent = initialBest.toString();
        const comboBadge = document.createElement('div');
        comboBadge.className = 'arrows-combo-badge hidden';
        const comboText = document.createElement('span');
        const comboBar = document.createElement('span');
        comboBar.className = 'arrows-combo-bar';
        comboBadge.append(comboText, comboBar);
        const gameArea = document.createElement('div');
        gameArea.className = 'arrows-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'arrows-canvas';
        gameArea.appendChild(canvas);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'arrows-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(hud, comboBadge, gameArea, restartBtn);
        container.appendChild(app);
        this.music = this.createMusicPlayer();
        this.music.init();
        this.game = new ArrowsGame(canvas, hud, timerStat.box, timerStat.value, comboBadge, comboText, comboBar, livesEl, levelEl, scoreEl, bestEl, restartBtn, initialBest, (score, level, lines) => {
            this.music?.fadeOut(1.6);
            if (context) {
                void context.onGameOver({ score, level, lines }).then(updated => {
                    if (updated && this.game) {
                        this.game.setBestScore(updated.user.best_score);
                    }
                });
            }
        }, isNewRun => {
            if (isNewRun) {
                this.music?.resetHistory();
            }
            void this.music?.playNextTrack(1.0);
        });
        const muteBtn = createMusicMuteButton(this.music);
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Правила игры';
        infoBtn.setAttribute('aria-label', 'Правила игры');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Правила: Стрелки', this.createHelpEntries(), isOpen => {
            this.game?.setPaused(isOpen);
            this.music?.setPaused(isOpen);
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
            extraActions.append(muteBtn, infoBtn);
        }
        this.game.start();
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        super.unmount();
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
        return { box, value };
    }
    createHelpEntries() {
        const arrowRenderer = new ArrowBodyRenderer();
        const portalRenderer = new PortalRenderer();
        const renderPreview = (ctx, size, mechanic, paletteIdx) => {
            const cell = size / 3;
            const palette = mechanic === 'BONUS'
                ? { id: 'bonus_gold', main: '#fabd2f', light: '#fbf1c7', dark: '#fe8019' }
                : mechanic === 'ICE'
                    ? { id: 'ice_cyan', main: '#83a598', light: '#fbf1c7', dark: '#458588' }
                    : ARROW_PALETTES[paletteIdx];
            const sample = {
                id: 1,
                cells: [
                    { x: 2, y: 1 },
                    { x: 1, y: 1 },
                    { x: 0, y: 1 }
                ],
                headDir: 'RIGHT',
                mechanic,
                palette,
                state: 'IDLE',
                escapeDir: 'RIGHT',
                escapeWaypoints: [],
                escapeDistance: 5,
                escapeProgress: 0,
                blockedProgress: 0,
                blockedMaxSteps: 0,
                blockedWaypoints: [],
                blockedHitPoint: null,
                slideWaypoints: [],
                slideDistance: 0,
                slideProgress: 0,
                slideTargetCells: []
            };
            arrowRenderer.render(ctx, sample, [sample.cells], cell, 1, 0);
        };
        return [
            {
                section: 'Базовые правила',
                name: 'Вывод стрелок',
                stats: 'Клик / тап • 3 жизни на уровень',
                description: 'Нажимай на стрелки со свободным путём перед головой. Столкновение отнимает жизнь и сбрасывает комбо.',
                render: (ctx, size) => renderPreview(ctx, size, 'NORMAL', 0)
            },
            {
                name: 'Счётчик комбо на скорость',
                stats: 'Пауза < 1.5 сек • множитель ×2 -> ×5',
                description: 'Если выводить стрелки одну за другой быстрее чем за 1.5 секунды, множитель очков растёт (×2, ×3, ×4, ×5).',
                render: (ctx, size) => renderPreview(ctx, size, 'NORMAL', 5)
            },
            {
                section: 'Усложнённые механики',
                name: 'Ледяные стрелки',
                stats: 'С 3 уровня • Скольжение до первой преграды',
                description: 'Бирюзовая стрелка со снежинкой. Если путь закрыт, она не отнимает жизнь, а скользит вперёд до первой преграды и остаётся на новой позиции («пятнашки» внутри клубка).',
                render: (ctx, size) => renderPreview(ctx, size, 'ICE', 2)
            },
            {
                name: 'Бонус-стрелка',
                stats: 'Спрятана в глубине клубка',
                description: 'Сияющая золотая стрелка. При её освобождении автоматически разрешаются все соседние стрелки.',
                render: (ctx, size) => renderPreview(ctx, size, 'BONUS', 5)
            },
            {
                name: 'Замки и ключи',
                stats: 'Со 2 уровня • -15 × ур. за клик по замку',
                description: 'Стрелка с замком заблокирована, пока не выведешь ключ того же цвета. Клик по закрытой стрелке штрафует очки.',
                render: (ctx, size) => renderPreview(ctx, size, 'LOCKED', 5)
            },
            {
                name: 'Порталы',
                stats: 'Со 2 уровня • больше с ростом уровня',
                description: 'Если путь стрелки проходит через портал, она продолжает движение из парного портала в том же направлении.',
                render: (ctx, size) => {
                    portalRenderer.render(ctx, [{ id: 1, entry: { x: 0, y: 0 }, exit: { x: 1, y: 1 }, color: '#d3869b' }], size / 2, 1);
                }
            },
            {
                name: 'Уровни на время',
                stats: 'Каждый 4-й уровень • 3:30 -> 2:00',
                description: 'На каждом 4-м уровне включается таймер, который сокращается с каждым циклом.'
            }
        ];
    }
}
//# sourceMappingURL=ArrowsModule.js.map