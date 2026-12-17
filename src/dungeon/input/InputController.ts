import { DungeonAction } from '../core/Types.js';

export class InputController {
  private onAction: (action: DungeonAction) => void;
  private swipeStartX: number | null = null;
  private swipeStartY: number | null = null;
  private pointerDownX: number | null = null;
  private pointerDownY: number | null = null;
  private pointerDownTime: number = 0;
  private didSwipe: boolean = false;
  private abortController: AbortController = new AbortController();

  constructor(onAction: (action: DungeonAction) => void, touchTarget?: HTMLElement | null) {
    this.onAction = onAction;
    const { signal } = this.abortController;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event), {
      signal
    });
    if (touchTarget) {
      this.bindTouchGestures(touchTarget, signal);
    }
  }

  public destroy(): void {
    this.abortController.abort();
  }

  private emit(action: DungeonAction, vibrateMs: number = 10): void {
    this.onAction(action);
    if (vibrateMs > 0 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(vibrateMs);
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const keyMap: Record<string, DungeonAction> = {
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

  private bindTouchGestures(target: HTMLElement, signal: AbortSignal): void {
    target.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        this.swipeStartX = event.clientX;
        this.swipeStartY = event.clientY;
        this.pointerDownX = event.clientX;
        this.pointerDownY = event.clientY;
        this.pointerDownTime = performance.now();
        this.didSwipe = false;
      },
      { signal }
    );
    target.addEventListener(
      'pointermove',
      (event: PointerEvent) => {
        if (this.swipeStartX === null || this.swipeStartY === null) {
          return;
        }
        const dx = event.clientX - this.swipeStartX;
        const dy = event.clientY - this.swipeStartY;
        if (Math.hypot(dx, dy) < 28) {
          return;
        }
        const action: DungeonAction =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';
        this.didSwipe = true;
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.emit(action);
      },
      { signal }
    );
    target.addEventListener(
      'pointerup',
      (event: PointerEvent) => {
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
      },
      { signal }
    );
    target.addEventListener(
      'pointercancel',
      () => {
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.pointerDownX = null;
        this.pointerDownY = null;
      },
      { signal }
    );
  }
}
