import { PromotionPiece } from '../core/Types.js';

export interface ChessInputHandlers {
  onBoardPointerDown: (clientX: number, clientY: number) => void;
  onPromotionSelect: (promo: PromotionPiece) => void;
  onSanBufferChange: (buffer: string) => void;
  onSanInput: (buffer: string, forceCommit: boolean) => boolean;
  onRestartRequested: () => void;
  canHandleKeyboard: () => boolean;
}

export class ChessInputController {
  private abortController: AbortController = new AbortController();
  private sanBuffer: string = '';
  private resetTimerId: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    promotionOverlay: HTMLElement,
    handlers: ChessInputHandlers
  ) {
    const { signal } = this.abortController;
    canvas.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        this.clearBuffer(handlers);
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
            this.clearBuffer(handlers);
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
        const target = event.target as HTMLElement | null;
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
          } else {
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
            } else {
              this.scheduleAutoClear(handlers);
            }
          }
        }
      },
      { signal }
    );
  }

  public resetBuffer(): void {
    if (this.resetTimerId !== null) {
      window.clearTimeout(this.resetTimerId);
      this.resetTimerId = null;
    }
    this.sanBuffer = '';
  }

  public destroy(): void {
    this.resetBuffer();
    this.abortController.abort();
  }

  private scheduleAutoClear(handlers: ChessInputHandlers): void {
    if (this.resetTimerId !== null) {
      window.clearTimeout(this.resetTimerId);
    }
    this.resetTimerId = window.setTimeout(() => {
      this.resetTimerId = null;
      this.clearBuffer(handlers);
    }, 2500);
  }

  private clearBuffer(handlers: ChessInputHandlers): void {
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
