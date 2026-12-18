export class ChessInputController {
    constructor(canvas, promotionOverlay, handlers) {
        this.abortController = new AbortController();
        const { signal } = this.abortController;
        canvas.addEventListener('pointerdown', (event) => {
            handlers.onBoardPointerDown(event.clientX, event.clientY);
        }, { signal });
        const promoButtons = promotionOverlay.querySelectorAll('[data-promo]');
        promoButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const promo = btn.dataset.promo;
                if (promo) {
                    handlers.onPromotionSelect(promo);
                }
            }, { signal });
        });
        window.addEventListener('keydown', (event) => {
            if (!handlers.canHandleKeyboard()) {
                return;
            }
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                handlers.onStepBackward();
            }
            else if (event.key === 'ArrowRight') {
                event.preventDefault();
                handlers.onStepForward();
            }
        }, { signal });
    }
    destroy() {
        this.abortController.abort();
    }
}
//# sourceMappingURL=ChessInputController.js.map