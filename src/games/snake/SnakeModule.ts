import { GameModule } from '../../portal/GameModule.js';
import { SnakeGame } from './SnakeGame.js';

export class SnakeModule implements GameModule {
  public readonly id = 'snake';
  public readonly title = 'Змейка';
  public readonly description = 'Классическая аркада в стиле Gruvbox с препятствиями и уровнями.';
  public readonly icon = '🐍';
  public readonly available = true;
  private game: SnakeGame | null = null;

  public mount(container: HTMLElement): void {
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

  public unmount(): void {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
  }

  private createDpad(): HTMLElement {
    const dpad = document.createElement('div');
    dpad.className = 'snake-dpad';
    const buttons: Array<{ dir?: string; className: string; label: string }> = [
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
