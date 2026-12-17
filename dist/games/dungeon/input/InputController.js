export class InputController {
    constructor(onAction, touchTarget) {
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.pointerDownX = null;
        this.pointerDownY = null;
        this.pointerDownTime = 0;
        this.didSwipe = false;
        this.abortController = new AbortController();
        this.onAction = onAction;
        const { signal } = this.abortController;
        window.addEventListener('keydown', (event) => this.handleKeyDown(event), {
            signal
        });
        if (touchTarget) {
            this.bindTouchGestures(touchTarget, signal);
        }
    }
    destroy() {
        this.abortController.abort();
    }
    emit(action, vibrateMs = 10) {
        this.onAction(action);
        if (vibrateMs > 0 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(vibrateMs);
        }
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
            KeyD: 'RIGHT',
            Space: 'WAIT',
            Period: 'WAIT'
        };
        const action = keyMap[event.code];
        if (action) {
            event.preventDefault();
            this.emit(action);
        }
    }
    bindTouchGestures(target, signal) {
        target.addEventListener('pointerdown', (event) => {
            this.swipeStartX = event.clientX;
            this.swipeStartY = event.clientY;
            this.pointerDownX = event.clientX;
            this.pointerDownY = event.clientY;
            this.pointerDownTime = performance.now();
            this.didSwipe = false;
        }, { signal });
        target.addEventListener('pointermove', (event) => {
            if (this.swipeStartX === null || this.swipeStartY === null) {
                return;
            }
            const dx = event.clientX - this.swipeStartX;
            const dy = event.clientY - this.swipeStartY;
            if (Math.hypot(dx, dy) < 28) {
                return;
            }
            const action = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';
            this.didSwipe = true;
            this.swipeStartX = null;
            this.swipeStartY = null;
            this.emit(action);
        }, { signal });
        target.addEventListener('pointerup', (event) => {
            if (this.pointerDownX !== null && this.pointerDownY !== null) {
                const totalDx = event.clientX - this.pointerDownX;
                const totalDy = event.clientY - this.pointerDownY;
                const elapsed = performance.now() - this.pointerDownTime;
                if (!this.didSwipe && Math.hypot(totalDx, totalDy) < 18 && elapsed < 320) {
                    this.emit('WAIT', 8);
                }
            }
            this.swipeStartX = null;
            this.swipeStartY = null;
            this.pointerDownX = null;
            this.pointerDownY = null;
        }, { signal });
        target.addEventListener('pointercancel', () => {
            this.swipeStartX = null;
            this.swipeStartY = null;
            this.pointerDownX = null;
            this.pointerDownY = null;
        }, { signal });
    }
}
//# sourceMappingURL=InputController.js.map