import { DungeonGame } from './DungeonGame.js';
import { DungeonBoardRenderer } from './renderers/DungeonBoardRenderer.js';
import { EntityRenderer } from './renderers/EntityRenderer.js';
import { DungeonCodexModal } from './ui/DungeonCodexModal.js';
export class DungeonModule {
    constructor() {
        this.id = 'dungeon';
        this.title = 'Подземелье';
        this.description = '';
        this.icon = '';
        this.available = true;
        this.game = null;
        this.codex = null;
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
            const entityRenderer = new EntityRenderer();
            entityRenderer.renderItem(ctx, { id: 1, kind: 'KEY', x: 1, y: 1 }, gridSize, 1.1);
            entityRenderer.renderEnemy(ctx, {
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
            entityRenderer.renderPlayer(ctx, {
                x: 2,
                y: 3,
                prevX: 2,
                prevY: 3,
                hp: 20,
                maxHp: 20,
                atk: 4,
                def: 1,
                hasKey: true,
                facingX: 1
            }, { x: 2, y: 3 }, gridSize, 1.1, 0);
        }
        container.appendChild(canvas);
    }
    mount(container) {
        const app = document.createElement('div');
        app.className = 'dungeon-app';
        const hud = document.createElement('div');
        hud.className = 'dungeon-hud';
        const hpEl = this.createStatBox(hud, 'Здоровье');
        const statsEl = this.createStatBox(hud, 'Снаряжение');
        const floorEl = this.createStatBox(hud, 'Этаж');
        const scoreEl = this.createStatBox(hud, 'Счёт');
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
        this.game = new DungeonGame(canvas, hpEl, statsEl, floorEl, scoreEl, restartBtn);
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Герой и противники';
        infoBtn.setAttribute('aria-label', 'Герой и противники');
        infoBtn.textContent = '?';
        this.codex = new DungeonCodexModal(app, isOpen => {
            this.game?.setPaused(isOpen);
            infoBtn.classList.toggle('active', isOpen);
        });
        infoBtn.addEventListener('click', () => {
            if (this.codex?.isOpen()) {
                this.codex.close();
            }
            else {
                this.codex?.open();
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
        this.codex = null;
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
}
//# sourceMappingURL=DungeonModule.js.map