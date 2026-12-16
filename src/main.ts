import { SnakeGame } from './SnakeGame.js';

function initGame(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const scoreElement = document.getElementById('score');
  const levelElement = document.getElementById('level');
  const restartButton = document.getElementById('restart-btn') as HTMLButtonElement | null;
  const dpadElement = document.getElementById('dpad');
  if (canvas && scoreElement && levelElement && restartButton) {
    const game = new SnakeGame(canvas, scoreElement, levelElement, restartButton, dpadElement);
    game.start();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}
