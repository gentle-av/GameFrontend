import { PromotionPiece } from '../core/Types.js';

export interface ChessInputHandlers {
  onBoardPointerDown: (clientX: number, clientY: number) => void;
  onPromotionSelect: (promo: PromotionPiece) => void;
  onStepBackward: () => void;
  onStepForward: () => void;
  canHandleKeyboard: () => boolean;
}

export class ChessInputController {
  private abortController: AbortController = new AbortController();

  constructor(
    canvas: HTMLCanvasElement,
    promotionOverlay: HTMLElement,
    handlers: ChessInputHandlers
  ) {
    const { signal } = this.abortController;
    canvas.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        handlers.onBoardPointerDown(event.clientX, event.clientY);
      },
      { signal }
    );
    const promoButtons = promotionOverlay.querySelectorAll<HTMLButtonElement>('[data-promo]');
    promoButtons.forEach(btn => {
      btn.addEventListener(
        'click',
        () => {
          const promo = btn.dataset.promo as PromotionPiece | undefined;
          if (promo) {
            handlers.onPromotionSelect(promo);
          }
        },
        { signal }
      );
    });
    window.addEventListener(
      'keydown',
      (event: KeyboardEvent) => {
        if (!handlers.canHandleKeyboard()) {
          return;
        }
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          handlers.onStepBackward();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          handlers.onStepForward();
        }
      },
      { signal }
    );
  }

  public destroy(): void {
    this.abortController.abort();
  }
}
