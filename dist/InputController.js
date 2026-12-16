export class InputController {
    constructor(onDirectionChange, dpadElement) {
        this.onDirectionChange = onDirectionChange;
        window.addEventListener('keydown', (event) => this.handleKeyDown(event));
        if (dpadElement) {
            this.bindDpad(dpadElement);
        }
    }
    bindDpad(dpadElement) {
        const validDirections = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
        const buttons = dpadElement.querySelectorAll('[data-dir]');
        buttons.forEach(button => {
            button.addEventListener('pointerdown', (event) => {
                event.preventDefault();
                const dir = button.dataset.dir;
                if (dir && validDirections.includes(dir)) {
                    this.onDirectionChange(dir);
                }
            });
        });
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