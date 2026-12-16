export class InputController {
    constructor(onDirectionChange, dpadElement, swipeTarget) {
        this.dpadElement = null;
        this.activeDpadDir = null;
        this.isDpadSliding = false;
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.swipeThreshold = 24;
        this.onDirectionChange = onDirectionChange;
        window.addEventListener('keydown', (event) => this.handleKeyDown(event));
        if (dpadElement) {
            this.dpadElement = dpadElement;
            this.bindDpadSlide(dpadElement);
        }
        if (swipeTarget) {
            this.bindSwipe(swipeTarget);
        }
    }
    emitDirection(direction) {
        this.onDirectionChange(direction);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
        }
    }
    bindDpadSlide(dpadElement) {
        const updateFromPoint = (clientX, clientY) => {
            const target = document.elementFromPoint(clientX, clientY);
            const button = target?.closest('[data-dir]');
            const dir = button?.dataset.dir;
            if (dir && this.isValidDirection(dir)) {
                if (this.activeDpadDir !== dir) {
                    this.activeDpadDir = dir;
                    this.highlightButton(dir);
                    this.emitDirection(dir);
                }
            }
            else {
                this.activeDpadDir = null;
                this.highlightButton(null);
            }
        };
        const stopSlide = () => {
            this.isDpadSliding = false;
            this.activeDpadDir = null;
            this.highlightButton(null);
        };
        dpadElement.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            this.isDpadSliding = true;
            updateFromPoint(event.clientX, event.clientY);
        });
        window.addEventListener('pointermove', (event) => {
            if (!this.isDpadSliding) {
                return;
            }
            updateFromPoint(event.clientX, event.clientY);
        });
        window.addEventListener('pointerup', stopSlide);
        window.addEventListener('pointercancel', stopSlide);
    }
    highlightButton(activeDir) {
        if (!this.dpadElement) {
            return;
        }
        const buttons = this.dpadElement.querySelectorAll('[data-dir]');
        buttons.forEach(btn => {
            if (btn.dataset.dir === activeDir) {
                btn.classList.add('active');
            }
            else {
                btn.classList.remove('active');
            }
        });
    }
    bindSwipe(target) {
        target.addEventListener('pointerdown', (event) => {
            if (this.isDpadSliding) {
                return;
            }
            this.swipeStartX = event.clientX;
            this.swipeStartY = event.clientY;
        });
        target.addEventListener('pointermove', (event) => {
            if (this.swipeStartX === null || this.swipeStartY === null || this.isDpadSliding) {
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
        });
        const resetSwipe = () => {
            this.swipeStartX = null;
            this.swipeStartY = null;
        };
        target.addEventListener('pointerup', resetSwipe);
        target.addEventListener('pointercancel', resetSwipe);
    }
    isValidDirection(value) {
        return value === 'UP' || value === 'DOWN' || value === 'LEFT' || value === 'RIGHT';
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