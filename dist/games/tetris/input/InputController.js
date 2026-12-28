export class InputController {
    constructor(onAction, canvas, keybindings) {
        this.dasDirection = null;
        this.dasTimer = 0;
        this.arrTimer = 0;
        this.dasDelay = 0.14;
        this.arrInterval = 0.04;
        this.softDropActive = false;
        this.touchActive = false;
        this.touchMoved = false;
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.touchLastX = 0;
        this.touchLastY = 0;
        this.touchStartTime = 0;
        this.onAction = onAction;
        this.canvas = canvas;
        this.keybindings = keybindings;
        this.keyDownHandler = (e) => this.handleKeyDown(e);
        this.keyUpHandler = (e) => this.handleKeyUp(e);
        this.touchStartHandler = (e) => this.handleTouchStart(e);
        this.touchMoveHandler = (e) => this.handleTouchMove(e);
        this.touchEndHandler = (e) => this.handleTouchEnd(e);
        window.addEventListener('keydown', this.keyDownHandler);
        window.addEventListener('keyup', this.keyUpHandler);
        this.canvas.addEventListener('touchstart', this.touchStartHandler, { passive: false });
        this.canvas.addEventListener('touchmove', this.touchMoveHandler, { passive: false });
        this.canvas.addEventListener('touchend', this.touchEndHandler, { passive: false });
        this.canvas.addEventListener('touchcancel', this.touchEndHandler, { passive: false });
    }
    isSoftDropActive() {
        return this.softDropActive;
    }
    resetState() {
        this.dasDirection = null;
        this.dasTimer = 0;
        this.arrTimer = 0;
        if (this.softDropActive) {
            this.softDropActive = false;
            this.onAction('SOFT_DROP_END');
        }
        this.touchActive = false;
    }
    update(dt) {
        if (this.dasDirection !== null) {
            this.dasTimer += dt;
            if (this.dasTimer >= this.dasDelay) {
                this.arrTimer += dt;
                while (this.arrTimer >= this.arrInterval) {
                    this.arrTimer -= this.arrInterval;
                    this.onAction(this.dasDirection);
                }
            }
        }
    }
    destroy() {
        window.removeEventListener('keydown', this.keyDownHandler);
        window.removeEventListener('keyup', this.keyUpHandler);
        this.canvas.removeEventListener('touchstart', this.touchStartHandler);
        this.canvas.removeEventListener('touchmove', this.touchMoveHandler);
        this.canvas.removeEventListener('touchend', this.touchEndHandler);
        this.canvas.removeEventListener('touchcancel', this.touchEndHandler);
    }
    handleKeyDown(e) {
        const code = e.code;
        const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
        const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
        const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
        const upCode = this.keybindings?.getCode('global.up') ?? 'KeyK';
        const rotCwCode = this.keybindings?.getCode('tetris.rotateCw') ?? 'Space';
        const rotCcwCode = this.keybindings?.getCode('tetris.rotateCcw') ?? 'KeyU';
        const hardDropCode = this.keybindings?.getCode('tetris.hardDrop') ?? 'Enter';
        const holdCode = this.keybindings?.getCode('tetris.hold') ?? 'KeyC';
        const pauseCode = this.keybindings?.getCode('tetris.pause') ?? 'KeyP';
        const restartCode = this.keybindings?.getCode('tetris.restart') ?? 'KeyR';
        if (code === leftCode) {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('LEFT');
                this.dasDirection = 'LEFT';
                this.dasTimer = 0;
                this.arrTimer = 0;
            }
            return;
        }
        if (code === rightCode) {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('RIGHT');
                this.dasDirection = 'RIGHT';
                this.dasTimer = 0;
                this.arrTimer = 0;
            }
            return;
        }
        if (code === downCode) {
            e.preventDefault();
            if (!this.softDropActive) {
                this.softDropActive = true;
                this.onAction('SOFT_DROP_START');
            }
            return;
        }
        if (code === rotCwCode || code === upCode || code === 'KeyX') {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('ROTATE_CW');
            }
            return;
        }
        if (code === rotCcwCode || code === 'KeyZ' || code === 'ControlLeft') {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('ROTATE_CCW');
            }
            return;
        }
        if (code === holdCode || code === 'ShiftLeft' || code === 'ShiftRight') {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('HOLD');
            }
            return;
        }
        if (code === hardDropCode) {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('HARD_DROP');
            }
            return;
        }
        if (code === pauseCode) {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('PAUSE');
            }
            return;
        }
        if (code === restartCode) {
            e.preventDefault();
            if (!e.repeat) {
                this.onAction('RESTART');
            }
        }
    }
    handleKeyUp(e) {
        const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
        const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
        const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
        if (e.code === leftCode) {
            if (this.dasDirection === 'LEFT') {
                this.dasDirection = null;
                this.dasTimer = 0;
            }
            return;
        }
        if (e.code === rightCode) {
            if (this.dasDirection === 'RIGHT') {
                this.dasDirection = null;
                this.dasTimer = 0;
            }
            return;
        }
        if (e.code === downCode) {
            if (this.softDropActive) {
                this.softDropActive = false;
                this.onAction('SOFT_DROP_END');
            }
        }
    }
    handleTouchStart(e) {
        e.preventDefault();
        if (e.touches.length === 0) {
            return;
        }
        const t = e.touches[0];
        this.touchActive = true;
        this.touchMoved = false;
        this.touchStartX = t.clientX;
        this.touchStartY = t.clientY;
        this.touchLastX = t.clientX;
        this.touchLastY = t.clientY;
        this.touchStartTime = performance.now();
    }
    handleTouchMove(e) {
        e.preventDefault();
        if (!this.touchActive || e.touches.length === 0) {
            return;
        }
        const t = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        const cellPx = Math.max(16, rect.width / 10);
        const dx = t.clientX - this.touchLastX;
        const dy = t.clientY - this.touchLastY;
        if (Math.abs(dx) >= cellPx * 0.85) {
            const steps = Math.trunc(dx / (cellPx * 0.85));
            for (let i = 0; i < Math.abs(steps); i++) {
                this.onAction(steps < 0 ? 'LEFT' : 'RIGHT');
            }
            this.touchLastX += steps * cellPx * 0.85;
            this.touchMoved = true;
        }
        if (dy > cellPx * 0.85) {
            if (!this.softDropActive) {
                this.softDropActive = true;
                this.onAction('SOFT_DROP_START');
            }
            this.touchLastY = t.clientY;
            this.touchMoved = true;
        }
    }
    handleTouchEnd(e) {
        e.preventDefault();
        if (!this.touchActive) {
            return;
        }
        this.touchActive = false;
        if (this.softDropActive) {
            this.softDropActive = false;
            this.onAction('SOFT_DROP_END');
        }
        const changed = e.changedTouches[0];
        if (!changed) {
            return;
        }
        const totalDx = changed.clientX - this.touchStartX;
        const totalDy = changed.clientY - this.touchStartY;
        const elapsed = performance.now() - this.touchStartTime;
        if (totalDy < -28 && Math.abs(totalDy) > Math.abs(totalDx) * 1.15) {
            this.onAction('ROTATE_CW');
            return;
        }
        if (totalDy > 50 && elapsed < 260 && Math.abs(totalDy) > Math.abs(totalDx) * 1.4) {
            this.onAction('HARD_DROP');
            return;
        }
        if (!this.touchMoved && Math.hypot(totalDx, totalDy) < 16) {
            this.onAction('ROTATE_CW');
        }
    }
}
//# sourceMappingURL=InputController.js.map