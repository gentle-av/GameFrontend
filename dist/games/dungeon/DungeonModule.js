import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { DungeonAudio } from './audio/DungeonAudio.js';
import { DungeonGame } from './DungeonGame.js';
import { DungeonBoardRenderer } from './renderers/DungeonBoardRenderer.js';
import { EnemyRenderer } from './renderers/EnemyRenderer.js';
import { ItemRenderer } from './renderers/ItemRenderer.js';
import { PlayerRenderer } from './renderers/PlayerRenderer.js';
export class DungeonModule {
    constructor() {
        this.id = 'dungeon';
        this.title = 'Подземелье';
        this.available = true;
        this.game = null;
        this.helpModal = null;
        this.audio = null;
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
            const tiles = [
                ['WALL', 'WALL', 'WALL', 'WALL', 'WALL', 'WALL'],
                ['WALL', 'FLOOR', 'FLOOR', 'FLOOR', 'FLOOR', 'WALL'],
                ['WALL', 'FLOOR', 'FLOOR', 'FLOOR', 'FLOOR', 'WALL'],
                ['WALL', 'FLOOR', 'FLOOR', 'FLOOR', 'FLOOR', 'WALL'],
                ['WALL', 'FLOOR', 'FLOOR', 'FLOOR', 'FLOOR', 'WALL'],
                ['WALL', 'WALL', 'WALL', 'WALL', 'WALL', 'WALL']
            ];
            const vis = Array.from({ length: 6 }, () => Array(6).fill('VISIBLE'));
            const boardRenderer = new DungeonBoardRenderer();
            boardRenderer.render(ctx, size, size, tileCount, tileCount, gridSize, tiles, vis, { x: 2, y: 3 }, { x: 4, y: 1 }, true, { tint: '#fe8019', torch: '#fabd2f', accent: '#fbf1c7' }, 1.1);
            const itemRenderer = new ItemRenderer();
            itemRenderer.render(ctx, { id: 1, kind: 'KEY', x: 1, y: 1 }, gridSize, 1.1);
            const enemyRenderer = new EnemyRenderer();
            enemyRenderer.render(ctx, {
                id: 2,
                kind: 'DEMON',
                x: 4,
                y: 3,
                prevX: 4,
                prevY: 3,
                hp: 10,
                maxHp: 10,
                atk: 4,
                def: 1,
                scoreValue: 50,
                lungeX: 0,
                lungeY: 0
            }, gridSize, 1, 1.1);
            const playerRenderer = new PlayerRenderer();
            playerRenderer.render(ctx, {
                x: 2,
                y: 3,
                prevX: 2,
                prevY: 3,
                hp: 20,
                maxHp: 20,
                atk: 4,
                def: 1,
                hasKey: true,
                gateKeys: 0,
                facingX: 1
            }, { x: 2, y: 3 }, gridSize, 1.1, 0);
        }
        container.appendChild(canvas);
    }
    mount(container, context) {
        const initialBest = context?.stats?.user.best_score ?? 0;
        const app = document.createElement('div');
        app.className = 'dungeon-app';
        const hud = document.createElement('div');
        hud.className = 'dungeon-hud';
        const hpEl = this.createStatBox(hud, 'Здоровье');
        const statsEl = this.createStatBox(hud, 'Снаряжение');
        const floorEl = this.createStatBox(hud, 'Этаж');
        const scoreEl = this.createStatBox(hud, 'Счёт');
        const bestEl = this.createStatBox(hud, 'Рекорд');
        bestEl.textContent = initialBest.toString();
        const gameArea = document.createElement('div');
        gameArea.className = 'dungeon-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'dungeon-canvas';
        gameArea.appendChild(canvas);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'dungeon-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(hud, gameArea, restartBtn);
        container.appendChild(app);
        this.audio = new DungeonAudio();
        this.audio.init();
        this.game = new DungeonGame(canvas, hpEl, statsEl, floorEl, scoreEl, bestEl, restartBtn, initialBest, (score, floor) => {
            if (context) {
                void context.onGameOver({ score, level: floor }).then(updated => {
                    if (updated && this.game) {
                        this.game.setBestScore(updated.user.best_score);
                    }
                });
            }
        }, this.audio);
        const muteBtn = document.createElement('button');
        muteBtn.type = 'button';
        muteBtn.className = 'game-modal-action-btn';
        const updateMuteBtn = () => {
            const muted = this.audio?.isMuted() ?? false;
            muteBtn.textContent = muted ? '🔇' : '🔊';
            muteBtn.title = muted ? 'Включить звук' : 'Выключить звук';
            muteBtn.setAttribute('aria-label', muteBtn.title);
            muteBtn.classList.toggle('active', !muted);
        };
        updateMuteBtn();
        muteBtn.addEventListener('click', () => {
            this.audio?.init();
            this.audio?.toggleMute();
            updateMuteBtn();
        });
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Герой и противники';
        infoBtn.setAttribute('aria-label', 'Герой и противники');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Герой и бестиарий', this.createHelpEntries(), isOpen => {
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
            extraActions.append(muteBtn, infoBtn);
        }
        this.game.start();
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        if (this.audio) {
            this.audio.destroy();
            this.audio = null;
        }
        this.helpModal = null;
    }
    createStatBox(parent, label) {
        const box = document.createElement('div');
        box.className = 'dungeon-stat';
        const title = document.createElement('span');
        title.className = 'dungeon-stat-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'dungeon-stat-value';
        value.textContent = '0';
        box.append(title, value);
        parent.appendChild(box);
        return value;
    }
    createHelpEntries() {
        const enemyRenderer = new EnemyRenderer();
        const itemRenderer = new ItemRenderer();
        const playerRenderer = new PlayerRenderer();
        const drawEnemy = (ctx, size, kind) => {
            enemyRenderer.render(ctx, {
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
        };
        const drawItem = (ctx, size, kind) => {
            itemRenderer.render(ctx, { id: 1, kind, x: 0, y: 0 }, size, 1.2);
        };
        return [
            {
                section: 'Персонаж',
                name: 'Искатель приключений',
                stats: 'HP 20 • ⚔4 • 🛡1 • Факел 4.6 • H J K L',
                description: 'Движение на H J K L, атака при шаге на врага. Пробел, точка (.) или тап — пропуск хода.',
                render: (ctx, size) => {
                    playerRenderer.render(ctx, {
                        x: 0,
                        y: 0,
                        prevX: 0,
                        prevY: 0,
                        hp: 20,
                        maxHp: 20,
                        atk: 4,
                        def: 1,
                        hasKey: false,
                        gateKeys: 0,
                        facingX: 1
                    }, { x: 0, y: 0 }, size, 1.2, 0);
                }
            },
            {
                section: 'Противники (базовые статы и рост каждые 3 этажа)',
                name: 'Слизень',
                stats: 'Этаж 1+ • HP 5 (+2/3 эт.) • ⚔2 (+1/3 эт.) • 🛡0',
                description: 'Самый слабый враг. Медленный, блуждает случайно, на первых этажах падает с 1 удара.',
                render: (ctx, size) => drawEnemy(ctx, size, 'SLIME')
            },
            {
                name: 'Скелет',
                stats: 'Этаж 2+ • HP 8 (+2/3 эт.) • ⚔4 (+1/3 эт.) • 🛡1 (+1/6 эт.)',
                description: 'Имеет броню и уверенно преследует героя при прямом зрительном контакте.',
                render: (ctx, size) => drawEnemy(ctx, size, 'SKELETON')
            },
            {
                name: 'Тёмный маг',
                stats: 'Этаж 3+ • HP 6 (+2/3 эт.) • ⚔3 (+1/3 эт.) • 🛡0',
                description: 'Стреляет магией по прямой на дистанции 2–3 клетки, если путь не перекрыт.',
                render: (ctx, size) => drawEnemy(ctx, size, 'MAGE')
            },
            {
                name: 'Призрак',
                stats: 'Этаж 4+ • HP 6 (+2/3 эт.) • ⚔3 (+1/3 эт.) • 🛡0',
                description: 'Проходит сквозь стены, но атакует только выйдя на открытый пол.',
                render: (ctx, size) => drawEnemy(ctx, size, 'GHOST')
            },
            {
                name: 'Демон',
                stats: 'Этаж 5+ • HP 12 (+3/3 эт.) • ⚔5 (+1/3 эт.) • 🛡2 (+1/6 эт.)',
                description: 'Опасный противник с высокой атакой и крепкой броней.',
                render: (ctx, size) => drawEnemy(ctx, size, 'DEMON')
            },
            {
                name: 'Хранитель этажа (Босс)',
                stats: 'Этаж 6+ • HP 18 (+4/3 эт.) • ⚔5 (+1/3 эт.) • 🛡2 (+1/6 эт.)',
                description: 'Охраняет выход в глубоких подземельях. После победы роняет ключ от лестницы.',
                render: (ctx, size) => drawEnemy(ctx, size, 'BOSS')
            },
            {
                section: 'Предметы и прогресс',
                name: 'Ключ и снаряжение',
                stats: '🔑 Выход • 🧪 +8 HP • ⚔ +1 • 🛡 +1 (+4 HP)',
                description: 'Собери ключ, чтобы открыть лестницу вниз. Спуск даёт +2 макс. HP и лечит +4 HP.',
                render: (ctx, size) => drawItem(ctx, size, 'KEY')
            },
            {
                name: 'Ларьки с припасами',
                stats: 'Прочность 12+ • Урон: ⚔ АТК + 🛡 ЗАЩ • Внутри: 🍖 или экипировка',
                description: 'Вскрываются за 1–3 удара в зависимости от прокачки героя. Каждый удар тратит ход.',
                render: (ctx, size) => {
                    itemRenderer.renderCrate(ctx, { id: 1, x: 0, y: 0, hp: 8, maxHp: 12 }, size, 5, 1.2);
                }
            },
            {
                section: 'Предметы и прогресс',
                name: 'Ключ и снаряжение',
                stats: '🔑 Выход • 🧪 +8 HP • ⚔ +1 • 🛡 +1 (+4 HP)',
                description: 'Собери ключ, чтобы открыть лестницу вниз. Спуск даёт +2 макс. HP и лечит +4 HP.',
                render: (ctx, size) => drawItem(ctx, size, 'KEY')
            }
        ];
    }
}
//# sourceMappingURL=DungeonModule.js.map