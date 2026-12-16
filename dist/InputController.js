export class InputController {
    constructor(onDirectionChange) {
        this.onDirectionChange = onDirectionChange;
        window.addEventListener('keydown', (event) => this.handleKeyDown(event));
    }
    handleKeyDown(event) {
        const keyMap = {
            ArrowUp: 'UP',
            KeyW: 'UP',
            ArrowDown: 'DOWN',
            KeyS: 'DOWN',
            ArrowLeft: 'LEFT',
            KeyA: 'LEFT',
            ArrowRight: 'RIGHT',
            KeyD: 'RIGHT'
        };
        const direction = keyMap[event.code];
        if (direction) {
            this.onDirectionChange(direction);
        }
    }
}
//# sourceMappingURL=InputController.js.map