export class InputController {
    constructor(onDirectionChange, swipeTarget, onRestart, keybindings) {
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.swipeThreshold = 24;
        this.abortController = new AbortController();
        this.onDirectionChange = onDirectionChange;
        this.keybindings = keybindings;
        const { signal } = this.abortController;
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && onRestart) {
                event.preventDefault();
                onRestart();
                return;
            }
            this.handleKeyDown(event);
        }, { signal });
        if (swipeTarget) {
            this.bindSwipe(swipeTarget, signal);
        }
    }
    destroy() {
        this.abortController.abort();
    }
    emitDirection(direction) {
        this.onDirectionChange(direction);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
        }
    }
    bindSwipe(target, signal) {
        target.addEventListener('pointerdown', (event) => {
            this.swipeStartX = event.clientX;
            this.swipeStartY = event.clientY;
        }, { signal });
        target.addEventListener('pointermove', (event) => {
            if (this.swipeStartX === null || this.swipeStartY === null) {
                return;
            }
            const dx = event.clientX - this.swipeStartX;
            const dy = event.clientY - this.swipeStartY;
            if (Math.hypot(dx, dy) < this.swipeThreshold) {
                return;
            }
            const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';
            this.swipeStartX = event.clientX;
            this.swipeStartY = event.clientY;
            this.emitDirection(direction);
        }, { signal });
        const resetSwipe = () => {
            this.swipeStartX = null;
            this.swipeStartY = null;
        };
        target.addEventListener('pointerup', resetSwipe, { signal });
        target.addEventListener('pointercancel', resetSwipe, { signal });
    }
    handleKeyDown(event) {
        const upCode = this.keybindings?.getCode('global.up') ?? 'KeyK';
        const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
        const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
        const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
        let direction = null;
        if (event.code === upCode) {
            direction = 'UP';
        }
        else if (event.code === downCode) {
            direction = 'DOWN';
        }
        else if (event.code === leftCode) {
            direction = 'LEFT';
        }
        else if (event.code === rightCode) {
            direction = 'RIGHT';
        }
        if (direction) {
            event.preventDefault();
            this.onDirectionChange(direction);
        }
    }
}
//# sourceMappingURL=InputController.js.map