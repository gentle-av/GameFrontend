import { PortalMusicPlayer } from '../../core/audio/PortalMusicPlayer.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { BoardRenderer } from './renderers/BoardRenderer.js';
import { FoodRenderer } from './renderers/FoodRenderer.js';
import { SnakeBodyRenderer } from './renderers/SnakeBodyRenderer.js';
import { SnakeHeadRenderer } from './renderers/SnakeHeadRenderer.js';
import { SnakeGame } from './SnakeGame.js';
export class SnakeModule {
    constructor() {
        this.id = 'snake';
        this.title = 'Змейка';
        this.available = true;
        this.game = null;
        this.helpModal = null;
        this.music = null;
    }
    renderIcon(container) {
        const canvas = document.createElement('canvas');
        canvas.className = 'game-card-icon-canvas';
        const dpr = window.devicePixelRatio || 1;
        const tileCount = 6;
        const gridSize = Math.round((128 * dpr) / tileCount);
        const size = gridSize * tileCount;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const palette = {
                head: '#fe8019',
                body: '#d65d0e',
                stripe: '#fabd2f',
                accent: '#fbf1c7'
            };
            const boardRenderer = new BoardRenderer();
            boardRenderer.render(ctx, size, tileCount, gridSize, palette, 1, 7, []);
            const foodRenderer = new FoodRenderer();
            foodRenderer.render(ctx, { x: 4, y: 1 }, gridSize, 0.8);
            const snakePoints = [
                { x: 3, y: 2 },
                { x: 2, y: 2 },
                { x: 2, y: 3 },
                { x: 2, y: 4 },
                { x: 1, y: 4 },
                { x: 1, y: 5 }
            ];
            const bodyRenderer = new SnakeBodyRenderer();
            bodyRenderer.render(ctx, snakePoints, palette, gridSize, 1.2, snakePoints.length, 0);
            const headRenderer = new SnakeHeadRenderer();
            headRenderer.render(ctx, snakePoints[0], 'RIGHT', palette, gridSize, 0.55, 1.2, false, snakePoints.length, 0);
        }
        container.appendChild(canvas);
    }
    mount(container, context) {
        const initialBest = context?.stats?.user.best_score ?? 0;
        const app = document.createElement('div');
        app.className = 'snake-app';
        const hud = document.createElement('div');
        hud.className = 'snake-hud';
        const scoreWrap = document.createElement('span');
        scoreWrap.textContent = 'Счёт: ';
        const scoreEl = document.createElement('strong');
        scoreEl.textContent = '0';
        scoreWrap.appendChild(scoreEl);
        const bestWrap = document.createElement('span');
        bestWrap.textContent = 'Рекорд: ';
        const bestEl = document.createElement('strong');
        bestEl.textContent = initialBest.toString();
        bestWrap.appendChild(bestEl);
        const levelWrap = document.createElement('span');
        levelWrap.textContent = 'Уровень: ';
        const levelEl = document.createElement('strong');
        levelEl.textContent = '1';
        levelWrap.appendChild(levelEl);
        hud.append(scoreWrap, bestWrap, levelWrap);
        const gameArea = document.createElement('div');
        gameArea.className = 'snake-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'snake-canvas';
        gameArea.appendChild(canvas);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'snake-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(hud, gameArea, restartBtn);
        container.appendChild(app);
        this.music = new PortalMusicPlayer('dungeon_muted');
        this.music.init();
        this.game = new SnakeGame(canvas, scoreEl, bestEl, levelEl, restartBtn, initialBest, (score, level) => {
            this.music?.fadeOut(1.6);
            if (context) {
                void context.onGameOver({ score, level }).then(updated => {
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
        this.helpModal = new GameHelpModal(app, 'Правила: Змейка', this.createHelpEntries(), isOpen => {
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
        if (this.music) {
            this.music.destroy();
            this.music = null;
        }
        this.helpModal = null;
    }
    createHelpEntries() {
        const palette = {
            head: '#fe8019',
            body: '#d65d0e',
            stripe: '#fabd2f',
            accent: '#fbf1c7'
        };
        return [
            {
                section: 'Управление',
                name: 'Движение змеи',
                stats: 'H J K L • Свайпы на экране',
                description: 'Меняй направление движения (H — влево, J — вниз, K — вверх, L — вправо). Разворот на 180° заблокирован.',
                render: (ctx, size) => {
                    const headRenderer = new SnakeHeadRenderer();
                    headRenderer.render(ctx, { x: 0, y: 0 }, 'RIGHT', palette, size, 0.4, 1, false, 8, 0);
                }
            },
            {
                section: 'Цель и прогресс',
                name: 'Яблоки и очки',
                stats: '+10 × уровень за яблоко',
                description: 'Собирай яблоки, чтобы увеличивать длину и набирать очки.',
                render: (ctx, size) => {
                    const foodRenderer = new FoodRenderer();
                    foodRenderer.render(ctx, { x: 0, y: 0 }, size, 0.8);
                }
            },
            {
                name: 'Смена уровня',
                stats: 'Макс. длина: 20 клеток',
                description: 'При достижении 20 сегментов змея сбрасывается до 3, цвет меняется, а скорость растёт.'
            },
            {
                name: 'Препятствия',
                stats: 'Стены • Края поля • Хвост',
                description: 'Столкновение с каменными блоками, границей поля или собственным телом завершает игру.'
            }
        ];
    }
}
//# sourceMappingURL=SnakeModule.js.map