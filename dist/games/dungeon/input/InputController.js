export class InputController {
    constructor(onAction, touchTarget, onZoomChange, onRestart, keybindings) {
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.pointerDownX = null;
        this.pointerDownY = null;
        this.pointerDownTime = 0;
        this.didSwipe = false;
        this.activePointers = new Map();
        this.lastPinchDist = null;
        this.wasPinching = false;
        this.abortController = new AbortController();
        this.onAction = onAction;
        this.onZoomChange = onZoomChange;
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
        const zoomInCode = this.keybindings?.getCode('dungeon.zoomIn') ?? 'Equal';
        const zoomOutCode = this.keybindings?.getCode('dungeon.zoomOut') ?? 'Minus';
        const zoomResetCode = this.keybindings?.getCode('dungeon.zoomReset') ?? 'Digit0';
        if (event.code === zoomInCode || event.code === 'NumpadAdd') {
            event.preventDefault();
            this.onZoomChange?.(1.15);
            return;
        }
        if (event.code === zoomOutCode || event.code === 'NumpadSubtract') {
            event.preventDefault();
            this.onZoomChange?.(1 / 1.15);
            return;
        }
        if (event.code === zoomResetCode || event.code === 'Numpad0') {
            event.preventDefault();
            this.onZoomChange?.(1, true);
            return;
        }
        const upCode = this.keybindings?.getCode('global.up') ?? 'KeyK';
        const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
        const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
        const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
        const waitCode = this.keybindings?.getCode('dungeon.wait') ?? 'Space';
        let action = null;
        if (event.code === upCode) {
            action = 'UP';
        }
        else if (event.code === downCode) {
            action = 'DOWN';
        }
        else if (event.code === leftCode) {
            action = 'LEFT';
        }
        else if (event.code === rightCode) {
            action = 'RIGHT';
        }
        else if (event.code === waitCode || event.code === 'Period') {
            action = 'WAIT';
        }
        if (action) {
            event.preventDefault();
            this.emit(action);
        }
    }
    bindTouchGestures(target, signal) {
        target.addEventListener('wheel', (event) => {
            event.preventDefault();
            const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
            this.onZoomChange?.(factor);
        }, { passive: false, signal });
        target.addEventListener('pointerdown', (event) => {
            this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (this.activePointers.size >= 2) {
                this.wasPinching = true;
                this.lastPinchDist = this.getPinchDistance();
                this.swipeStartX = null;
                this.swipeStartY = null;
                return;
            }
            this.wasPinching = false;
            this.lastPinchDist = null;
            this.swipeStartX = event.clientX;
            this.swipeStartY = event.clientY;
            this.pointerDownX = event.clientX;
            this.pointerDownY = event.clientY;
            this.pointerDownTime = performance.now();
            this.didSwipe = false;
        }, { signal });
        target.addEventListener('pointermove', (event) => {
            if (this.activePointers.has(event.pointerId)) {
                this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            }
            if (this.activePointers.size >= 2) {
                const dist = this.getPinchDistance();
                if (dist !== null && this.lastPinchDist !== null && this.lastPinchDist > 0) {
                    const ratio = dist / this.lastPinchDist;
                    if (Math.abs(ratio - 1) > 0.005) {
                        this.onZoomChange?.(ratio);
                        this.lastPinchDist = dist;
                    }
                }
                else {
                    this.lastPinchDist = dist;
                }
                return;
            }
            if (this.wasPinching || this.swipeStartX === null || this.swipeStartY === null) {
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
        const handlePointerEnd = (event, isCancel) => {
            this.activePointers.delete(event.pointerId);
            if (this.activePointers.size < 2) {
                this.lastPinchDist = null;
            }
            if (!isCancel && !this.wasPinching && this.activePointers.size === 0) {
                if (this.pointerDownX !== null && this.pointerDownY !== null) {
                    const totalDx = event.clientX - this.pointerDownX;
                    const totalDy = event.clientY - this.pointerDownY;
                    const elapsed = performance.now() - this.pointerDownTime;
                    if (!this.didSwipe && Math.hypot(totalDx, totalDy) < 18 && elapsed < 320) {
                        this.emit('WAIT', 8);
                    }
                }
            }
            if (this.activePointers.size === 0) {
                this.wasPinching = false;
                this.swipeStartX = null;
                this.swipeStartY = null;
                this.pointerDownX = null;
                this.pointerDownY = null;
            }
        };
        target.addEventListener('pointerup', (event) => handlePointerEnd(event, false), {
            signal
        });
        target.addEventListener('pointercancel', (event) => handlePointerEnd(event, true), { signal });
    }
    getPinchDistance() {
        if (this.activePointers.size < 2) {
            return null;
        }
        const pts = Array.from(this.activePointers.values());
        return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
}
//# sourceMappingURL=InputController.js.map