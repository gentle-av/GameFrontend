export class InputController {
    constructor(canvas, onCellTap, onRestart) {
        this.downX = null;
        this.downY = null;
        this.abortController = new AbortController();
        this.canvas = canvas;
        this.onCellTap = onCellTap;
        const { signal } = this.abortController;
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && onRestart) {
                event.preventDefault();
                onRestart();
            }
        }, { signal });
        canvas.addEventListener('pointerdown', (event) => {
            this.downX = event.clientX;
            this.downY = event.clientY;
        }, { signal });
        canvas.addEventListener('pointerup', (event) => {
            if (this.downX === null || this.downY === null) {
                return;
            }
            const moveDist = Math.hypot(event.clientX - this.downX, event.clientY - this.downY);
            this.downX = null;
            this.downY = null;
            if (moveDist > 22) {
                return;
            }
            const rect = this.canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
                return;
            }
            const normX = (event.clientX - rect.left) / rect.width;
            const normY = (event.clientY - rect.top) / rect.height;
            if (normX >= 0 && normX <= 1 && normY >= 0 && normY <= 1) {
                this.onCellTap(normX, normY);
            }
        }, { signal });
        canvas.addEventListener('pointercancel', () => {
            this.downX = null;
            this.downY = null;
        }, { signal });
    }
    destroy() {
        this.abortController.abort();
    }
}
//# sourceMappingURL=InputController.js.map