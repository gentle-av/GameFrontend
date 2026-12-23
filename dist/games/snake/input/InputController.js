export class InputController {
    constructor(onDirectionChange, swipeTarget, onRestart) {
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.swipeThreshold = 24;
        this.abortController = new AbortController();
        this.onDirectionChange = onDirectionChange;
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
        const keyMap = {
            KeyK: 'UP',
            KeyJ: 'DOWN',
            KeyH: 'LEFT',
            KeyL: 'RIGHT'
        };
        const direction = keyMap[event.code];
        if (direction) {
            event.preventDefault();
            this.onDirectionChange(direction);
        }
    }
}
//# sourceMappingURL=InputController.js.map