export class ChessInputController {
    constructor(canvas, promotionOverlay, handlers) {
        this.abortController = new AbortController();
        this.sanBuffer = '';
        this.resetTimerId = null;
        const { signal } = this.abortController;
        canvas.addEventListener('pointerdown', (event) => {
            this.clearBuffer(handlers);
            handlers.onBoardPointerDown(event.clientX, event.clientY);
        }, { signal });
        const promoButtons = promotionOverlay.querySelectorAll('[data-promo]');
        promoButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const promo = btn.dataset.promo;
                if (promo) {
                    this.clearBuffer(handlers);
                    handlers.onPromotionSelect(promo);
                }
            }, { signal });
        });
        window.addEventListener('keydown', (event) => {
            if (!handlers.canHandleKeyboard()) {
                return;
            }
            const target = event.target;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
                return;
            }
            if (event.ctrlKey || event.metaKey || event.altKey) {
                return;
            }
            if (event.key === 'Escape' || event.key === ' ') {
                if (this.sanBuffer.length > 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.clearBuffer(handlers);
                }
                return;
            }
            if (event.key === 'Backspace') {
                if (this.sanBuffer.length > 0) {
                    event.preventDefault();
                    this.sanBuffer = this.sanBuffer.slice(0, -1);
                    handlers.onSanBufferChange(this.sanBuffer);
                    this.scheduleAutoClear(handlers);
                }
                return;
            }
            if (event.key === 'Enter') {
                if (this.sanBuffer.length > 0) {
                    event.preventDefault();
                    handlers.onSanInput(this.sanBuffer, true);
                    this.clearBuffer(handlers);
                }
                else {
                    event.preventDefault();
                    handlers.onRestartRequested();
                }
                return;
            }
            if (/^[a-hA-H1-8nbrqkNBRQKoO0xX=-]$/.test(event.key)) {
                event.preventDefault();
                if (this.sanBuffer.length < 8) {
                    this.sanBuffer += event.key;
                    handlers.onSanBufferChange(this.sanBuffer);
                    if (handlers.onSanInput(this.sanBuffer, false)) {
                        this.clearBuffer(handlers);
                    }
                    else {
                        this.scheduleAutoClear(handlers);
                    }
                }
            }
        }, { signal });
    }
    resetBuffer() {
        if (this.resetTimerId !== null) {
            window.clearTimeout(this.resetTimerId);
            this.resetTimerId = null;
        }
        this.sanBuffer = '';
    }
    destroy() {
        this.resetBuffer();
        this.abortController.abort();
    }
    scheduleAutoClear(handlers) {
        if (this.resetTimerId !== null) {
            window.clearTimeout(this.resetTimerId);
        }
        this.resetTimerId = window.setTimeout(() => {
            this.resetTimerId = null;
            this.clearBuffer(handlers);
        }, 2500);
    }
    clearBuffer(handlers) {
        if (this.resetTimerId !== null) {
            window.clearTimeout(this.resetTimerId);
            this.resetTimerId = null;
        }
        if (this.sanBuffer.length > 0) {
            this.sanBuffer = '';
            handlers.onSanBufferChange('');
        }
    }
}
//# sourceMappingURL=ChessInputController.js.map