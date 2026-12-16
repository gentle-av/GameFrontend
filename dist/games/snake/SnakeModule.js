import { SnakeGame } from './SnakeGame.js';
import { SnakeHeadRenderer } from './renderers/SnakeHeadRenderer.js';
export class SnakeModule {
    constructor() {
        this.id = 'snake';
        this.title = 'Змейка';
        this.description = 'Классическая аркада с препятствиями и уровнями.';
        this.icon = '';
        this.available = true;
        this.game = null;
    }
    renderIcon(container) {
        const canvas = document.createElement('canvas');
        canvas.className = 'game-card-icon-canvas';
        const dpr = window.devicePixelRatio || 1;
        const size = Math.round(44 * dpr);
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
            const headSize = size * 0.62;
            const offsetCells = (size - headSize) / (2 * headSize);
            const headRenderer = new SnakeHeadRenderer();
            headRenderer.render(ctx, { x: offsetCells - 0.14, y: offsetCells }, 'RIGHT', palette, headSize, 0.55, 0.95, false, 10, 0);
        }
        container.appendChild(canvas);
    }
    mount(container) {
        const app = document.createElement('div');
        app.className = 'snake-app';
        const hud = document.createElement('div');
        hud.className = 'snake-hud';
        const scoreWrap = document.createElement('span');
        scoreWrap.textContent = 'Счёт: ';
        const scoreEl = document.createElement('strong');
        scoreEl.textContent = '0';
        scoreWrap.appendChild(scoreEl);
        const levelWrap = document.createElement('span');
        levelWrap.textContent = 'Уровень: ';
        const levelEl = document.createElement('strong');
        levelEl.textContent = '1';
        levelWrap.appendChild(levelEl);
        hud.append(scoreWrap, levelWrap);
        const gameArea = document.createElement('div');
        gameArea.className = 'snake-game-area';
        const canvas = document.createElement('canvas');
        canvas.className = 'snake-canvas';
        const dpad = this.createDpad();
        gameArea.append(canvas, dpad);
        const restartBtn = document.createElement('button');
        restartBtn.type = 'button';
        restartBtn.className = 'snake-restart-btn hidden';
        restartBtn.textContent = 'Играть снова';
        app.append(hud, gameArea, restartBtn);
        container.appendChild(app);
        this.game = new SnakeGame(canvas, scoreEl, levelEl, restartBtn, dpad);
        this.game.start();
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
    }
    createDpad() {
        const dpad = document.createElement('div');
        dpad.className = 'snake-dpad';
        const buttons = [
            { dir: 'UP', className: 'dpad-btn dpad-up', label: '▲' },
            { dir: 'LEFT', className: 'dpad-btn dpad-left', label: '◀' },
            { className: 'dpad-center', label: '' },
            { dir: 'RIGHT', className: 'dpad-btn dpad-right', label: '▶' },
            { dir: 'DOWN', className: 'dpad-btn dpad-down', label: '▼' }
        ];
        buttons.forEach(item => {
            if (!item.dir) {
                const center = document.createElement('div');
                center.className = item.className;
                dpad.appendChild(center);
                return;
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = item.className;
            btn.dataset.dir = item.dir;
            btn.textContent = item.label;
            dpad.appendChild(btn);
        });
        return dpad;
    }
}
//# sourceMappingURL=SnakeModule.js.map