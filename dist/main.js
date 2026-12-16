import { SnakeGame } from './SnakeGame.js';
function initGame() {
    const canvas = document.getElementById('game-canvas');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');
    const restartButton = document.getElementById('restart-btn');
    if (canvas && scoreElement && levelElement && restartButton) {
        const game = new SnakeGame(canvas, scoreElement, levelElement, restartButton);
        game.start();
    }
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
}
else {
    initGame();
}
//# sourceMappingURL=main.js.map