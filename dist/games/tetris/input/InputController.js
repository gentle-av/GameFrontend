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
        window.addEventListener('keydown', (event) => this.handleKeyDown(event), { signal });
        window.addEventListener('keyup', (event) => this.handleKeyUp(event), { signal });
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
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
            event.preventDefault();
            this.emit('LEFT');
        }
        else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
            event.preventDefault();
            this.emit('RIGHT');
        }
        else if (event.code === 'ArrowUp' || event.code === 'KeyW' || event.code === 'KeyX') {
            if (!event.repeat) {
                event.preventDefault();
                this.emit('ROTATE_CW', 14);
            }
        }
        else if (event.code === 'KeyZ' || event.code === 'ControlLeft') {
            if (!event.repeat) {
                event.preventDefault();
                this.emit('ROTATE_CCW', 14);
            }
        }
        else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
            event.preventDefault();
            if (!event.repeat) {
                this.emit('SOFT_DROP_START', 0);
            }
        }
        else if (event.code === 'Space') {
            if (!event.repeat) {
                event.preventDefault();
                this.emit('HARD_DROP', 24);
            }
        }
    }
    handleKeyUp(event) {
        if (event.code === 'ArrowDown' || event.code === 'KeyS') {
            this.emit('SOFT_DROP_END', 0);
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
            const stepX = 26;
            const stepY = 30;
            if (Math.abs(dx) >= stepX && Math.abs(dx) > Math.abs(dy)) {
                this.didSwipe = true;
                this.swipeStartX = event.clientX;
                this.emit(dx > 0 ? 'RIGHT' : 'LEFT');
            }
            else if (dy >= stepY && Math.abs(dy) > Math.abs(dx)) {
                this.didSwipe = true;
                this.swipeStartY = event.clientY;
                this.emit('SOFT_DROP_START', 8);
            }
            else if (dy <= -stepY && Math.abs(dy) > Math.abs(dx) && !this.didSwipe) {
                this.didSwipe = true;
                this.swipeStartY = event.clientY;
                this.emit('ROTATE_CW', 14);
            }
        }, { signal });
        target.addEventListener('pointerup', (event) => {
            this.emit('SOFT_DROP_END', 0);
            if (this.pointerDownX !== null && this.pointerDownY !== null) {
                const totalDx = event.clientX - this.pointerDownX;
                const totalDy = event.clientY - this.pointerDownY;
                const elapsed = performance.now() - this.pointerDownTime;
                if (!this.didSwipe && Math.hypot(totalDx, totalDy) < 22 && elapsed < 350) {
                    this.emit('ROTATE_CW', 14);
                }
                else if (totalDy > 95 && elapsed < 240 && Math.abs(totalDy) > Math.abs(totalDx) * 1.6) {
                    this.emit('HARD_DROP', 24);
                }
            }
            this.swipeStartX = null;
            this.swipeStartY = null;
            this.pointerDownX = null;
            this.pointerDownY = null;
        }, { signal });
        target.addEventListener('pointercancel', () => {
            this.emit('SOFT_DROP_END', 0);
            this.swipeStartX = null;
            this.swipeStartY = null;
            this.pointerDownX = null;
            this.pointerDownY = null;
        }, { signal });
    }
}
//# sourceMappingURL=InputController.js.map