import { BaseGameModule } from '../../portal/core/BaseGameModule.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { ArtifactRenderer } from './renderers/ArtifactRenderer.js';
import { BoardRenderer } from './renderers/BoardRenderer.js';
import { FoodRenderer } from './renderers/FoodRenderer.js';
import { ObstacleRenderer } from './renderers/ObstacleRenderer.js';
import { SnakeBodyRenderer } from './renderers/SnakeBodyRenderer.js';
import { SnakeHeadRenderer } from './renderers/SnakeHeadRenderer.js';
import { SnakeGame } from './SnakeGame.js';
export class SnakeModule extends BaseGameModule {
    constructor() {
        super(...arguments);
        this.id = 'snake';
        this.title = 'Змейка';
        this.game = null;
        this.helpModal = null;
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
        const effectBadge = document.createElement('span');
        effectBadge.className = 'snake-effect-badge hidden';
        const effectText = document.createElement('span');
        const effectBar = document.createElement('span');
        effectBar.className = 'snake-effect-bar';
        effectBadge.append(effectText, effectBar);
        const levelWrap = document.createElement('span');
        levelWrap.textContent = 'Уровень: ';
        const levelEl = document.createElement('strong');
        levelEl.textContent = '1';
        levelWrap.appendChild(levelEl);
        hud.append(scoreWrap, bestWrap, effectBadge, levelWrap);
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
        this.music = this.createMusicPlayer();
        this.music.init();
        this.game = new SnakeGame(canvas, scoreEl, bestEl, levelEl, effectBadge, effectText, effectBar, restartBtn, initialBest, (score, level) => {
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
        }, context?.keybindings);
        const muteBtn = createMusicMuteButton(this.music);
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Правила игры';
        infoBtn.setAttribute('aria-label', 'Правила игры');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Правила: Змейка', this.createHelpEntries(context?.keybindings), isOpen => {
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
    createHelpEntries(keybindings) {
        const left = keybindings?.getLabel('global.left') ?? 'H';
        const down = keybindings?.getLabel('global.down') ?? 'J';
        const up = keybindings?.getLabel('global.up') ?? 'K';
        const right = keybindings?.getLabel('global.right') ?? 'L';
        const palette = {
            head: '#fe8019',
            body: '#d65d0e',
            stripe: '#fabd2f',
            accent: '#fbf1c7'
        };
        const artifactRenderer = new ArtifactRenderer();
        const obstacleRenderer = new ObstacleRenderer();
        return [
            {
                section: 'Управление',
                name: 'Движение змеи',
                stats: `${left} ${down} ${up} ${right} • Свайпы на экране`,
                description: `Меняй направление движения (${left} — влево, ${down} — вниз, ${up} — вверх, ${right} — вправо). Попытка развернуться на 180° штрафуется на 5 × уровень очков.`,
                render: (ctx, size) => {
                    const headRenderer = new SnakeHeadRenderer();
                    headRenderer.render(ctx, { x: 0, y: 0 }, 'RIGHT', palette, size, 0.4, 1, false, 8, 0);
                }
            },
            {
                section: 'Цель и артефакты',
                name: 'Яблоки и очки',
                stats: '+10 × уровень за яблоко',
                description: 'Собирай яблоки, чтобы увеличивать длину и набирать очки. При достижении 20 сегментов змея сбрасывается до 3, а скорость растёт.',
                render: (ctx, size) => {
                    const foodRenderer = new FoodRenderer();
                    foodRenderer.render(ctx, { x: 0, y: 0 }, size, 0.8);
                }
            },
            {
                name: 'Отравленное яблоко',
                stats: '-2 сегмента • -5 × уровень очков',
                description: 'Фиолетовый плод, временно появляющийся на поле. Укорачивает змею и снимает немного очков.',
                render: (ctx, size) => {
                    artifactRenderer.renderArtifact(ctx, { kind: 'POISON', position: { x: 0, y: 0 }, expiresAt: 999999999 }, size, 0.8, 0);
                }
            },
            {
                name: 'Артефакт ускорения',
                stats: '+2 уровня скорости на 6.5с • ×2 очки',
                description: 'Золотая молния временно разгоняет змею, но удваивает награду за съеденные яблоки.',
                render: (ctx, size) => {
                    artifactRenderer.renderArtifact(ctx, { kind: 'SPEED', position: { x: 0, y: 0 }, expiresAt: 999999999 }, size, 0.8, 0);
                }
            },
            {
                name: 'Артефакт замедления',
                stats: '-2 уровня скорости на 7с • +10 × ур. очков',
                description: 'Ледяной кристалл временно снижает скорость змеи, помогая безопасно маневрировать на высоких уровнях.',
                render: (ctx, size) => {
                    artifactRenderer.renderArtifact(ctx, { kind: 'SLOW', position: { x: 0, y: 0 }, expiresAt: 999999999 }, size, 0.8, 0);
                }
            },
            {
                name: 'Артефакт «Щит»',
                stats: '1 заряд защиты • +15 × ур. очков',
                description: 'Позволяет один раз разбить каменный блок при столкновении или безопасно пройти сквозь собственный хвост.',
                render: (ctx, size) => {
                    artifactRenderer.renderArtifact(ctx, { kind: 'SHIELD', position: { x: 0, y: 0 }, expiresAt: 999999999 }, size, 0.8, 0);
                }
            },
            {
                section: 'Особые клетки и уровни',
                name: 'Порталы',
                stats: 'Со 2 уровня • 1–2 пары на карту',
                description: 'Телепортируют змею между парой точек с сохранением направления движения.',
                render: (ctx, size) => {
                    artifactRenderer.renderPortals(ctx, [{ id: 1, entry: { x: 0, y: 0 }, exit: { x: 1, y: 1 }, color: '#83a598' }], size / 2, 0.8);
                }
            },
            {
                name: 'Норы',
                stats: 'С 1 уровня • 3–5 нор на карту',
                description: 'Появляются вдалеке от змеи. При заползании в любую нору змея выныривает из случайной другой норы с сохранением направления.',
                render: (ctx, size) => {
                    artifactRenderer.renderBurrows(ctx, [{ x: 0, y: 0 }], size, 0.8);
                }
            },
            {
                name: 'Стенки-порталы и лёд',
                stats: 'Стенки: каждый 3-й ур. (-1 длина) • Лёд: с 3 ур.',
                description: 'На каждом 3-м уровне края поля переносят змею на противоположную сторону (снимая 1 сегмент, если длина > 3). На льду поворот заблокирован.',
                render: (ctx, size) => {
                    artifactRenderer.renderIce(ctx, [{ x: 0, y: 0 }], size, 0.8);
                }
            },
            {
                name: 'Динамические стены',
                stats: 'С 4 уровня • Сдвиг каждые 15–20с',
                description: 'Каменные блоки периодически мигают и перемещаются на другую свободную клетку. Со щитом их можно разрушать.',
                render: (ctx, size) => {
                    obstacleRenderer.render(ctx, [{ x: 0, y: 0 }], size, { r: 214, g: 93, b: 14 });
                }
            }
        ];
    }
}
//# sourceMappingURL=SnakeModule.js.map