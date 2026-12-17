import { GameModule } from '../../portal/GameModule.js';
import { TetrisGame } from './TetrisGame.js';
import { BoardRenderer } from './renderers/BoardRenderer.js';
import { PieceRenderer } from './renderers/PieceRenderer.js';

export class TetrisModule implements GameModule {
  public readonly id = 'tetris';
  public readonly title = 'Тетрис';
  public readonly description = '';
  public readonly icon = '';
  public readonly available = true;
  private game: TetrisGame | null = null;

  public renderIcon(container: HTMLElement): void {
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
      pieceRenderer.renderPieceBlocks(
        ctx,
        [
          { x: 0, y: 5 },
          { x: 1, y: 5 },
          { x: 2, y: 5 },
          { x: 1, y: 4 }
        ],
        'L',
        cellSize,
        0.9,
        0.7,
        0,
        true
      );
      pieceRenderer.renderPieceBlocks(
        ctx,
        [
          { x: 3, y: 5 },
          { x: 4, y: 5 },
          { x: 4, y: 4 },
          { x: 5, y: 4 }
        ],
        'S',
        cellSize,
        0.9,
        0.7,
        0,
        true
      );
      pieceRenderer.renderPieceBlocks(
        ctx,
        [
          { x: 2, y: 1 },
          { x: 1, y: 2 },
          {
            x: 2, y: 2
          },
          { x: 3, y: 2 }
        ],
        'T',
        cellSize,
        1.4,
        1.15,
        0,
        true
      );
    }
    container.appendChild(canvas);
  }

  public mount(container: HTMLElement): void {
    const app = document.createElement('div');
    app.className = 'tetris-app';
    const layout = document.createElement('div');
    layout.className = 'tetris-layout';
    const canvas = document.createElement('canvas');
    canvas.className = 'tetris-canvas';
    const side = document.createElement('aside');
    side.className = 'tetris-side';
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
    const levelEl = this.createStatRow(statsBox, 'Уровень');
    const linesEl = this.createStatRow(statsBox, 'Линии');
    side.append(nextBox, statsBox);
    layout.append(canvas, side);
    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'tetris-restart-btn hidden';
    restartBtn.textContent = 'Играть снова';
    app.append(layout, restartBtn);
    container.appendChild(app);
    this.game = new TetrisGame(canvas, nextCanvas, scoreEl, levelEl, linesEl, restartBtn);
    this.game.start();
  }

  public unmount(): void {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
  }

  private createStatRow(parent: HTMLElement, label: string): HTMLElement {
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
}
