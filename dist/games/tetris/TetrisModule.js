import { BaseGameModule } from '../../portal/core/BaseGameModule.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { BoardRenderer } from './renderers/BoardRenderer.js';
import { PieceRenderer } from './renderers/PieceRenderer.js';
import { TetrisGame } from './TetrisGame.js';
export class TetrisModule extends BaseGameModule {
    constructor() {
        super(...arguments);
        this.id = 'tetris';
        this.title = 'Тетрис';
        this.game = null;
        this.helpModal = null;
    }
    renderIcon(container) {
        const canvas = document.createElement('canvas');
        canvas.className = 'game-card-icon-canvas';
        const dpr = window.devicePixelRatio || 1;
        const cols = 6;
        const rows = 6;
        const cellSize = Math.round((128 * dpr) / cols);
        const size = cellSize * cols;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const boardRenderer = new BoardRenderer();
            boardRenderer.render(ctx, size, size, cols, rows, cellSize, 1, null);
            const pieceRenderer = new PieceRenderer();
            pieceRenderer.renderPieceBlocks(ctx, [
                { x: 0, y: 5 },
                { x: 1, y: 5 },
                { x: 2, y: 5 },
                { x: 1, y: 4 }
            ], 'L', cellSize, 0.9, 0.7, 0, true);
            pieceRenderer.renderPieceBlocks(ctx, [
                { x: 3, y: 5 },
                { x: 4, y: 5 },
                { x: 4, y: 4 },
                { x: 5, y: 4 }
            ], 'S', cellSize, 0.9, 0.7, 0, true);
            pieceRenderer.renderPieceBlocks(ctx, [
                { x: 2, y: 1 },
                { x: 1, y: 2 },
                { x: 2, y: 2 },
                { x: 3, y: 2 }
            ], 'T', cellSize, 1.4, 1.15, 0, true);
        }
        container.appendChild(canvas);
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        super.unmount();
        this.helpModal = null;
    }
    createStatRow(parent, label) {
        const row = document.createElement('div');
        row.className = 'tetris-stat-row';
        const title = document.createElement('span');
        title.className = 'tetris-panel-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'tetris-stat-value';
        value.textContent = '0';
        row.append(title, value);
        parent.appendChild(row);
        return value;
    }
    mount(container, context) {
        const initialBest = context?.stats?.user.best_score ?? 0;
        const app = document.createElement('div');
        app.className = 'tetris-app';
        const layout = document.createElement('div');
        layout.className = 'tetris-layout';
        const canvas = document.createElement('canvas');
        canvas.className = 'tetris-canvas';
        const side = document.createElement('aside');
        side.className = 'tetris-side';
        const holdBox = document.createElement('div');
        holdBox.className = 'tetris-panel';
        const holdTitle = document.createElement('span');
        holdTitle.className = 'tetris-panel-label';
        holdTitle.textContent = 'Карман';
        const holdCanvas = document.createElement('canvas');
        holdCanvas.className = 'tetris-hold-canvas';
        holdBox.append(holdTitle, holdCanvas);
        const nextBox = document.createElement('div');
        nextBox.className = 'tetris-panel';
        const nextTitle = document.createElement('span');
        nextTitle.className = 'tetris-panel-label';
        nextTitle.textContent = 'Далее';
        const nextCanvas = document.createElement('canvas');
        nextCanvas.className = 'tetris-next-canvas';
        nextBox.append(nextTitle, nextCanvas);
        const statsBox = document.createElement('div');
        statsBox.className = 'tetris-panel tetris-stats';
        const scoreEl = this.createStatRow(statsBox, 'Счёт');
        const bestEl = this.createStatRow(statsBox, 'Рекорд');
        bestEl.textContent = initialBest.toString();
        const levelEl = this.createStatRow(statsBox, 'Уровень');
        const linesEl = this.createStatRow(statsBox, 'Линии');
        side.append(holdBox, nextBox, statsBox);
        layout.append(canvas, side);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'tetris-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(layout, restartBtn);
        container.appendChild(app);
        this.music = this.createMusicPlayer();
        this.music.init();
        this.game = new TetrisGame(canvas, nextCanvas, holdCanvas, scoreEl, bestEl, levelEl, linesEl, restartBtn, initialBest, (score, level, lines) => {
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
        }, paused => {
            if (!this.helpModal?.isOpen()) {
                this.music?.setPaused(paused);
            }
        }, context?.keybindings);
        const muteBtn = createMusicMuteButton(this.music);
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Правила игры';
        infoBtn.setAttribute('aria-label', 'Правила игры');
        infoBtn.textContent = '?';
        this.helpModal = new GameHelpModal(app, 'Правила: Тетрис', this.createHelpEntries(context?.keybindings), isOpen => {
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
    createHelpEntries(keybindings) {
        const left = keybindings?.getLabel('global.left') ?? 'H';
        const right = keybindings?.getLabel('global.right') ?? 'L';
        const down = keybindings?.getLabel('global.down') ?? 'J';
        const up = keybindings?.getLabel('global.up') ?? 'K';
        const rotCw = keybindings?.getLabel('tetris.rotateCw') ?? 'Пробел';
        const rotCcw = keybindings?.getLabel('tetris.rotateCcw') ?? 'U';
        const hardDrop = keybindings?.getLabel('tetris.hardDrop') ?? 'Enter';
        const hold = keybindings?.getLabel('tetris.hold') ?? 'C';
        const pause = keybindings?.getLabel('tetris.pause') ?? 'P';
        const restart = keybindings?.getLabel('tetris.restart') ?? 'R';
        return [
            {
                section: 'Управление на клавиатуре',
                name: 'Сдвиг и поворот',
                stats: `${left} / ${right} — сдвиг • ${rotCw} / ${up} / X — по часовой • ${rotCcw} / Z / Ctrl — против`,
                description: `Перемещение фигуры по горизонтали (${left}/${right}) и вращение в обе стороны. При повороте у стены или других блоков фигура автоматически смещается в свободное место (Wall Kick).`,
                render: (ctx, size) => {
                    const pieceRenderer = new PieceRenderer();
                    const cell = size / 4;
                    pieceRenderer.renderPieceBlocks(ctx, [
                        { x: 1.5, y: 1 },
                        { x: 0.5, y: 2 },
                        { x: 1.5, y: 2 },
                        { x: 2.5, y: 2 }
                    ], 'T', cell, 1.2, 1, 0, true);
                }
            },
            {
                name: 'Ускорение и мгновенный сброс',
                stats: `${down} — мягкий спуск • ${hardDrop} — сброс`,
                description: `Удержание ${down} ускоряет падение (+1 очко за клетку). ${hardDrop} мгновенно опускает фигуру вниз (+2 очка за клетку), а после окончания игры запускает новую партию.`
            },
            {
                name: 'Карман (Hold), пауза и рестарт',
                stats: `${hold} / Shift — карман • ${pause} — пауза • ${restart} — новая игра`,
                description: `${hold} или Shift откладывает текущую фигуру в слот «Карман» или меняет её с уже сохранённой (повторный обмен доступен после фиксации фигуры). ${pause} ставит игру на паузу, ${restart} запускает новую партию.`
            },
            {
                section: 'Жесты на сенсорном экране',
                name: 'Свайпы и нажатия',
                stats: 'Тап / свайп вверх — поворот',
                description: 'Короткое нажатие (тап) или проведение пальцем снизу вверх (свайп вверх) поворачивают фигуру по часовой стрелке. Свайп влево или вправо двигает фигуру, свайп вниз ускоряет падение, а быстрый резкий свайп вниз мгновенно сбрасывает фигуру.'
            },
            {
                section: 'Механика и подсчёт очков',
                name: 'Генератор фигур и задержка фиксации',
                stats: 'Комплект из 7 фигур • 0.42 сек до фиксации',
                description: 'Фигуры выпадают перемешанными наборами по 7 разных штук (7-bag), поэтому не бывает долгих серий без нужной фигуры. После касания опоры есть 0.42 сек на подстройку позиции.'
            },
            {
                section: 'Очистка линий и рост уровня',
                name: 'Очистка линий и рост уровня',
                stats: '100 / 300 / 500 / 800 × уровень',
                description: 'За 1, 2, 3 или 4 одновременно убранные линии начисляются базовые очки, умноженные на текущий уровень. Каждые 10 линий повышают уровень и ускоряют падение.'
            }
        ];
    }
}
//# sourceMappingURL=TetrisModule.js.map