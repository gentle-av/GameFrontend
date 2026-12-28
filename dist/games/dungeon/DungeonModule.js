import { BaseGameModule } from '../../portal/core/BaseGameModule.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { DungeonAudio } from './audio/DungeonAudio.js';
import { HERO_PRESETS } from './core/HeroPresets.js';
import { DungeonGame } from './DungeonGame.js';
import { DungeonBoardRenderer } from './renderers/DungeonBoardRenderer.js';
import { EnemyRenderer } from './renderers/EnemyRenderer.js';
import { ItemRenderer } from './renderers/ItemRenderer.js';
import { PlayerRenderer } from './renderers/PlayerRenderer.js';
import { RoomEventRenderer } from './renderers/RoomEventRenderer.js';
import { DungeonLogModal } from './ui/DungeonLogModal.js';
export class DungeonModule extends BaseGameModule {
    constructor() {
        super(...arguments);
        this.id = 'dungeon';
        this.title = 'Подземелье';
        this.game = null;
        this.helpModal = null;
        this.audio = null;
        this.logModal = null;
    }
    createMusicPlayer() {
        return new DungeonAudio({
            storageKey: 'dungeon_muted',
            musicDir: './media/levels',
            tracksEndpoint: '/api/dungeon/tracks',
            fallbackPrefix: 'level'
        });
    }
    buildDeathModalOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'dungeon-death-overlay hidden';
        const card = document.createElement('div');
        card.className = 'dungeon-death-card';
        const titleElement = document.createElement('h3');
        titleElement.className = 'dungeon-death-title';
        titleElement.textContent = 'Герой повержен';
        const subtitleElement = document.createElement('p');
        subtitleElement.className = 'dungeon-death-subtitle';
        const canvas = document.createElement('canvas');
        canvas.className = 'dungeon-death-portrait';
        const grid = document.createElement('div');
        grid.className = 'dungeon-death-stats';
        const floorsElement = this.createDeathStatCell(grid, 'Пройдено уровней');
        const killsElement = this.createDeathStatCell(grid, 'Убито врагов');
        const trapsElement = this.createDeathStatCell(grid, 'Пройдено ловушек');
        const scoreElement = this.createDeathStatCell(grid, 'Итоговый счёт');
        const actions = document.createElement('div');
        actions.className = 'dungeon-death-actions';
        const restartButton = document.createElement('button');
        restartButton.type = 'button';
        restartButton.className = 'dungeon-restart-btn';
        restartButton.textContent = 'Играть снова';
        const changeHeroButton = document.createElement('button');
        changeHeroButton.type = 'button';
        changeHeroButton.className = 'dungeon-hero-switch-btn';
        changeHeroButton.textContent = 'Сменить героя';
        actions.append(restartButton, changeHeroButton);
        card.append(titleElement, subtitleElement, canvas, grid, actions);
        overlay.appendChild(card);
        return {
            overlay,
            canvas,
            titleElement,
            subtitleElement,
            floorsElement,
            killsElement,
            trapsElement,
            scoreElement,
            restartButton,
            changeHeroButton
        };
    }
    createDeathStatCell(parent, label) {
        const cell = document.createElement('div');
        cell.className = 'dungeon-death-stat';
        const lbl = document.createElement('span');
        lbl.className = 'dungeon-death-stat-label';
        lbl.textContent = label;
        const val = document.createElement('strong');
        val.className = 'dungeon-death-stat-value';
        val.textContent = '0';
        cell.append(lbl, val);
        parent.appendChild(cell);
        return val;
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
            boardRenderer.render(ctx, size, size, tileCount, tileCount, gridSize, tiles, vis, { x: 2, y: 3 }, 4.6, { x: 4, y: 1 }, true, { tint: '#fe8019', torch: '#fabd2f', accent: '#fbf1c7' }, 1.1);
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
                def: 2,
                visionRadius: 4.6,
                heroClass: 'KNIGHT',
                hasKey: true,
                gateKeys: 0,
                facingX: 1
            }, { x: 2, y: 3 }, gridSize, 1.1, 0);
        }
        container.appendChild(canvas);
    }
    buildHeroSelectOverlay(onSelect) {
        const overlay = document.createElement('div');
        overlay.className = 'dungeon-hero-overlay';
        const card = document.createElement('div');
        card.className = 'dungeon-hero-card';
        const title = document.createElement('h3');
        title.className = 'dungeon-hero-title';
        title.textContent = 'Выберите героя для спуска';
        const grid = document.createElement('div');
        grid.className = 'dungeon-hero-grid';
        const playerRenderer = new PlayerRenderer();
        const dpr = window.devicePixelRatio || 1;
        const iconSize = Math.round(56 * dpr);
        HERO_PRESETS.forEach(preset => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'dungeon-hero-option';
            const canvas = document.createElement('canvas');
            canvas.className = 'dungeon-hero-preview';
            canvas.width = iconSize;
            canvas.height = iconSize;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                playerRenderer.render(ctx, {
                    x: 0,
                    y: 0,
                    prevX: 0,
                    prevY: 0,
                    hp: preset.hp,
                    maxHp: preset.hp,
                    atk: preset.atk,
                    def: preset.def,
                    visionRadius: preset.visionRadius,
                    heroClass: preset.id,
                    hasKey: false,
                    gateKeys: 0,
                    facingX: 1
                }, { x: 0, y: 0 }, iconSize, 1.2, 0);
            }
            const info = document.createElement('div');
            info.className = 'dungeon-hero-info';
            const name = document.createElement('strong');
            name.className = 'dungeon-hero-name';
            name.textContent = preset.name + ' • ' + preset.role;
            const stats = document.createElement('span');
            stats.className = 'dungeon-hero-stats';
            stats.textContent =
                '❤ ' +
                    preset.hp +
                    ' • ⚔ ' +
                    preset.atk +
                    ' • 🛡 ' +
                    preset.def +
                    ' • 🔦 ' +
                    preset.visionRadius;
            const perk = document.createElement('span');
            perk.className = 'dungeon-hero-perk';
            perk.textContent = preset.perk;
            info.append(name, stats, perk);
            btn.append(canvas, info);
            btn.addEventListener('click', () => {
                overlay.classList.add('hidden');
                onSelect(preset.id);
            });
            grid.appendChild(btn);
        });
        card.append(title, grid);
        overlay.appendChild(card);
        return overlay;
    }
    mount(container, context) {
        const initialBest = context?.stats?.user.best_score ?? 0;
        const app = document.createElement('div');
        app.className = 'dungeon-app';
        const hud = document.createElement('div');
        hud.className = 'dungeon-hud';
        const hpEl = this.createStatBox(hud, 'Здоровье').value;
        const gearStat = this.createStatBox(hud, 'Снаряжение');
        gearStat.box.classList.add('dungeon-stat-wide');
        const statsEl = gearStat.value;
        const floorEl = this.createStatBox(hud, 'Этаж').value;
        const timerStat = this.createStatBox(hud, 'Время');
        timerStat.box.classList.add('hidden');
        const scoreEl = this.createStatBox(hud, 'Счёт').value;
        const bestStat = this.createStatBox(hud, 'Рекорд');
        bestStat.box.classList.add('dungeon-stat-best');
        const bestEl = bestStat.value;
        bestEl.textContent = initialBest.toString();
        const gameArea = document.createElement('div');
        gameArea.className = 'dungeon-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'dungeon-canvas';
        gameArea.appendChild(canvas);
        const deathModal = this.buildDeathModalOverlay();
        app.append(hud, gameArea, deathModal.overlay);
        container.appendChild(app);
        this.audio = this.createMusicPlayer();
        this.music = this.audio;
        this.audio.init();
        const heroOverlay = this.buildHeroSelectOverlay(heroId => {
            this.game?.setPaused(false);
            this.game?.start(heroId);
        });
        this.game = new DungeonGame(canvas, hud, hpEl, statsEl, floorEl, timerStat.box, timerStat.value, scoreEl, bestEl, deathModal, initialBest, (score, floor) => {
            if (context) {
                void context.onGameOver({ score, level: floor }).then(updated => {
                    if (updated && this.game) {
                        this.game.setBestScore(updated.user.best_score);
                    }
                });
            }
        }, () => {
            this.game?.setPaused(true);
            heroOverlay.classList.remove('hidden');
        }, this.audio, context?.keybindings);
        this.game.setPaused(true);
        this.audio.setPaused(false);
        app.appendChild(heroOverlay);
        const heroBtn = document.createElement('button');
        heroBtn.type = 'button';
        heroBtn.className = 'game-modal-action-btn';
        heroBtn.title = 'Сменить героя';
        heroBtn.setAttribute('aria-label', 'Сменить героя');
        heroBtn.textContent = '🧙';
        heroBtn.addEventListener('click', () => {
            this.helpModal?.close();
            this.logModal?.close();
            this.game?.setPaused(true);
            heroOverlay.classList.remove('hidden');
        });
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
        const logBtn = document.createElement('button');
        logBtn.type = 'button';
        logBtn.className = 'game-modal-action-btn';
        logBtn.title = 'Журнал сообщений';
        logBtn.setAttribute('aria-label', 'Журнал сообщений');
        logBtn.textContent = '📜';
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Герой и противники';
        infoBtn.setAttribute('aria-label', 'Герой и противники');
        infoBtn.textContent = '?';
        const syncPause = () => {
            const anyModalOpen = Boolean(this.helpModal?.isOpen()) ||
                Boolean(this.logModal?.isOpen()) ||
                !heroOverlay.classList.contains('hidden');
            this.game?.setPaused(anyModalOpen);
        };
        this.logModal = new DungeonLogModal(app, isOpen => {
            logBtn.classList.toggle('active', isOpen);
            syncPause();
        });
        this.helpModal = new GameHelpModal(app, 'Герой и бестиарий', this.createHelpEntries(context?.keybindings), isOpen => {
            infoBtn.classList.toggle('active', isOpen);
            syncPause();
        });
        logBtn.addEventListener('click', () => {
            if (this.logModal?.isOpen()) {
                this.logModal.close();
            }
            else {
                this.helpModal?.close();
                this.logModal?.open(this.game?.getEventLog() ?? []);
            }
        });
        infoBtn.addEventListener('click', () => {
            if (this.helpModal?.isOpen()) {
                this.helpModal.close();
            }
            else {
                this.logModal?.close();
                this.helpModal?.open();
            }
        });
        const extraActions = document.getElementById('game-modal-extra-actions');
        if (extraActions) {
            extraActions.append(heroBtn, muteBtn, logBtn, infoBtn);
        }
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        super.unmount();
        this.audio = null;
        this.helpModal = null;
        this.logModal = null;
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
        return { box, value };
    }
    createHelpEntries(keybindings) {
        const left = keybindings?.getLabel('global.left') ?? 'H';
        const down = keybindings?.getLabel('global.down') ?? 'J';
        const up = keybindings?.getLabel('global.up') ?? 'K';
        const right = keybindings?.getLabel('global.right') ?? 'L';
        const isMobile = typeof window !== 'undefined' &&
            (window.innerWidth <= 920 || window.innerHeight <= 540 || navigator.maxTouchPoints > 0);
        const timerRangeText = isMobile ? '300с -> 180с' : '150с -> 90с';
        const enemyRenderer = new EnemyRenderer();
        const itemRenderer = new ItemRenderer();
        const playerRenderer = new PlayerRenderer();
        const roomEventRenderer = new RoomEventRenderer();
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
        const heroEntries = HERO_PRESETS.map((preset, index) => ({
            section: index === 0
                ? 'Герои на выбор (управление: ' + left + ' ' + down + ' ' + up + ' ' + right + ' • смена: 🧙)'
                : undefined,
            name: preset.name + ' • ' + preset.role,
            stats: '❤ ' +
                preset.hp +
                ' • ⚔ ' +
                preset.atk +
                ' • 🛡 ' +
                preset.def +
                ' • 🔦 ' +
                preset.visionRadius,
            description: preset.perk,
            render: (ctx, size) => {
                playerRenderer.render(ctx, {
                    x: 0,
                    y: 0,
                    prevX: 0,
                    prevY: 0,
                    hp: preset.hp,
                    maxHp: preset.hp,
                    atk: preset.atk,
                    def: preset.def,
                    visionRadius: preset.visionRadius,
                    heroClass: preset.id,
                    hasKey: false,
                    gateKeys: 0,
                    facingX: 1
                }, { x: 0, y: 0 }, size, 1.2, 0);
            }
        }));
        return [
            ...heroEntries,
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
                section: 'Ключи и снаряжение',
                name: 'Золотой ключ',
                stats: 'Открывает спуск на следующий этаж • +50 × этаж очков',
                description: 'Необходим для спуска по лестнице. Умные враги могут украсть ключ — чтобы вернуть его, нужно победить похитителя.',
                render: (ctx, size) => drawItem(ctx, size, 'KEY')
            },
            {
                name: 'Ключ от решётки',
                stats: 'Открывает запертую решётку в коридоре • +25 × этаж очков',
                description: 'Зелёный ключ, позволяющий пройти через решётку без необходимости выбивать её силой.',
                render: (ctx, size) => drawItem(ctx, size, 'GATE_KEY')
            },
            {
                name: 'Целебное зелье',
                stats: 'Лечение: до +8 HP (слабеет с глубиной, минимум +2 HP)',
                description: 'Красный флакон восстанавливает здоровье героя или раненого врага, если тот доберётся до него первым.',
                render: (ctx, size) => drawItem(ctx, size, 'POTION')
            },
            {
                name: 'Пиршество',
                stats: 'До +12 HP • На 1–3 этажах также даёт +2 к макс. HP',
                description: 'Сытное жареное мясо, выпадающее из ларьков с припасами. Значительно восполняет здоровье.',
                render: (ctx, size) => drawItem(ctx, size, 'FEAST')
            },
            {
                name: 'Острый клинок',
                stats: 'Бонус: +1 АТК навсегда • +35 очков',
                description: 'Светлый меч, навсегда усиливающий атаку владельца.',
                render: (ctx, size) => drawItem(ctx, size, 'SWORD')
            },
            {
                name: 'Укреплённый щит',
                stats: 'Бонус: +1 ЗАЩ навсегда • +3 HP (на 5+ этаже +1 HP)',
                description: 'Бирюзовый щит, снижающий входящий урон от врагов и слегка восстанавливающий здоровье.',
                render: (ctx, size) => drawItem(ctx, size, 'SHIELD')
            },
            {
                section: 'Проклятые артефакты (выпадают из ларьков)',
                name: 'Флакон яда',
                stats: 'Урон: -(3 + этаж) HP (оставляет минимум 1 HP)',
                description: 'Мутное зелёное зелье из сундука. При подборе отравляет героя и отнимает здоровье, но не может добить насмерть.',
                render: (ctx, size) => drawItem(ctx, size, 'POISON')
            },
            {
                name: 'Проклятый клинок',
                stats: 'Штраф: -1 АТК (минимум до 1)',
                description: 'Багровый меч, затупляющий силы владельца при подборе. Ослабляет и героя, и врага, если тот наступит на него.',
                render: (ctx, size) => drawItem(ctx, size, 'CURSED_SWORD')
            },
            {
                name: 'Ржавый щит',
                stats: 'Штраф: -1 ЗАЩ (минимум до 0)',
                description: 'Тёмный проклятый щит из сундука, разъедающий броню при подборе.',
                render: (ctx, size) => drawItem(ctx, size, 'CURSED_SHIELD')
            },
            {
                section: 'Проклятые алтари (в пустых комнатах)',
                name: 'Алтарь крови',
                stats: 'Цена: -30% текущего HP (мин. 1 HP) • Награда: +1 АТК или +1 ЗАЩ',
                description: 'Багровый жертвенник в пустой комнате. При шаге на него забирает часть здоровья в обмен на постоянное усиление характеристик.',
                render: (ctx, size) => {
                    roomEventRenderer.renderAltar(ctx, { id: 1, kind: 'BLOOD', x: 0, y: 0, used: false }, size, 1.2);
                }
            },
            {
                name: 'Алтарь слепоты',
                stats: 'Цена: -1.5 обзора на текущий этаж • Награда: открывает ключ на карте',
                description: 'Окутывает героя тенью до конца этажа, но мгновенно снимает туман войны вокруг золотого ключа или выхода.',
                render: (ctx, size) => {
                    roomEventRenderer.renderAltar(ctx, { id: 2, kind: 'BLINDNESS', x: 0, y: 0, used: false }, size, 1.2);
                }
            },
            {
                name: 'Алтарь времени',
                stats: 'Только на этажах с таймером • +30с, но призывает 2 врагов',
                description: 'Продлевает обратный отсчёт на 30 секунд, но тут же вызывает двух скелетов.',
                render: (ctx, size) => {
                    roomEventRenderer.renderAltar(ctx, { id: 3, kind: 'TIME', x: 0, y: 0, used: false }, size, 1.2);
                }
            },
            {
                section: 'Испытания в комнатах',
                name: 'Руническая последовательность',
                stats: '3 руны (1 -> 2 -> 3) • Награда: Пиршество, клинок или щит',
                description: 'При входе в комнату руны вспыхивают, показывая порядок. Наступите на них по очереди, чтобы получить награду.',
                render: (ctx, size) => {
                    roomEventRenderer.renderRunePuzzle(ctx, {
                        id: 1,
                        room: { x: 0, y: 0, w: 3, h: 3 },
                        runes: [{ order: 1, x: 0, y: 0, activated: false }],
                        nextOrder: 1,
                        solved: false,
                        hintStartTime: 0
                    }, size, 0);
                }
            },
            {
                name: 'Тотем-арена',
                stats: 'Запирает комнату решётками • Награда: ключ от решётки + зелье',
                description: 'Активация тотема захлопывает все выходы из комнаты и призывает врагов. После победы над ними решётки исчезают.',
                render: (ctx, size) => {
                    roomEventRenderer.renderArenaTotem(ctx, { id: 1, x: 0, y: 0, room: { x: 0, y: 0, w: 3, h: 3 }, state: 'IDLE', gateIds: [], enemyIds: [] }, size, 1.2);
                }
            },
            {
                name: 'Хрупкий кристалл',
                stats: 'Ломается с 1 удара • Награда: Пиршество или Острый клинок',
                description: 'При входе в комнату страж пытается разбить кристалл раньше героя. Успейте нанести удар первым, чтобы забрать добычу.',
                render: (ctx, size) => {
                    roomEventRenderer.renderCrystal(ctx, { id: 1, x: 0, y: 0, room: { x: 0, y: 0, w: 3, h: 3 }, broken: false, alerted: false }, size, 1.2);
                }
            },
            {
                section: 'Уровни на время и запирающие ловушки (каждый 3-й этаж)',
                name: 'Этажи с таймером',
                stats: 'Этаж 3, 6, 9... • ' + timerRangeText + ' • Истечение = поражение',
                description: 'На каждом третьем этаже включается обратный отсчёт. Если не успеть спуститься по лестнице до нуля — герой погибнет.'
            },
            {
                name: 'Нажимная плита-ловушка',
                stats: 'Срабатывает при наступлении • Запирает решётку',
                description: 'Красная руническая плита в коридоре. При срабатывании захлопывает открытую решётку обратно и переносит новый ключ в самую дальнюю достижимую комнату.',
                render: (ctx, size) => {
                    itemRenderer.renderTrap(ctx, { id: 1, x: 0, y: 0, triggered: false }, size, 1.2);
                }
            },
            {
                name: 'Запирающая печать',
                stats: 'Забирает 1 ключ из инвентаря и возвращает его в глубину',
                description: 'Фиолетовая руна в комнатах на уровнях с таймером. При подборе изымает ключ от решётки (или золотой ключ) и прячет его в самой дальней достижимой комнате.',
                render: (ctx, size) => drawItem(ctx, size, 'CURSED_SEAL')
            },
            {
                section: 'Препятствия и тайники',
                name: 'Завалы и решётки',
                stats: 'Завал: ломается за ⚔+🛡 • Решётка: открывается ключом 🗝',
                description: 'Перегораживают коридоры. Каждый ключ от решётки открывает ровно одну решётку.',
                render: (ctx, size) => {
                    itemRenderer.renderGate(ctx, { id: 1, x: 0, y: 0, isOpen: false }, size, true);
                }
            },
            {
                name: 'Ларьки с припасами',
                stats: 'С 1 этажа • Прочность 11+ • Урон: ⚔ АТК + 🛡 ЗАЩ',
                description: 'Вскрываются за 1–3 удара. Внутри хранится пиршество или снаряжение, но с шансом ~30% выпадает проклятый артефакт.',
                render: (ctx, size) => {
                    itemRenderer.renderCrate(ctx, { id: 1, x: 0, y: 0, hp: 8, maxHp: 12 }, size, 5, 1.2);
                }
            },
            {
                name: 'Тайные комнаты',
                stats: 'Открываются после победы над главным врагом этажа',
                description: 'Замурованы в стенах до гибели босса или стража этажа. Внутри может храниться ключ от лестницы, ключ от решётки или редкая добыча.'
            }
        ];
    }
}
//# sourceMappingURL=DungeonModule.js.map