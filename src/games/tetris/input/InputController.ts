export type TetrisAction = 'LEFT' | 'RIGHT' | 'ROTATE_CW' | 'ROTATE_CCW' | 'SOFT_DROP_START' | 'SOFT_DROP_END' | 'HARD_DROP';

export class InputController {
  private onAction: (action: TetrisAction) => void;
  private swipeStartX: number | null = null;
  private swipeStartY: number | null = null;
  private pointerDownX: number | null = null;
  private pointerDownY: number | null = null;
  private pointerDownTime: number = 0;
  private didSwipe: boolean = false;
  private abortController: AbortController = new AbortController();

  constructor(onAction: (action: TetrisAction) => void, touchTarget?: HTMLElement | null) {
    this.onAction = onAction;
    const { signal } = this.abortController;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event), { signal });
    window.addEventListener('keyup', (event: KeyboardEvent) => this.handleKeyUp(event), { signal });
    if (touchTarget) {
      this.bindTouchGestures(touchTarget, signal);
    }
  }

  public destroy(): void {
    this.abortController.abort();
  }

  private emit(action: TetrisAction, vibrateMs: number = 10): void {
    this.onAction(action);
    if (vibrateMs > 0 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(vibrateMs);
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      event.preventDefault();
      this.emit('LEFT');
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      this.emit('RIGHT');
    } else if (event.code === 'ArrowUp' || event.code === 'KeyW' || event.code === 'KeyX') {
      if (!event.repeat) {
        event.preventDefault();
        this.emit('ROTATE_CW', 14);
      }
    } else if (event.code === 'KeyZ' || event.code === 'ControlLeft') {
      if (!event.repeat) {
        event.preventDefault();
        this.emit('ROTATE_CCW', 14);
      }
    } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      event.preventDefault();
      if (!event.repeat) {
        this.emit('SOFT_DROP_START', 0);
      }
    } else if (event.code === 'Space') {
      if (!event.repeat) {
        event.preventDefault();
        this.emit('HARD_DROP', 24);
      }
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      this.emit('SOFT_DROP_END', 0);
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
        const stepX = 26;
        const stepY = 30;
        if (Math.abs(dx) >= stepX && Math.abs(dx) > Math.abs(dy)) {
          this.didSwipe = true;
          this.swipeStartX = event.clientX;
          this.emit(dx > 0 ? 'RIGHT' : 'LEFT');
        } else if (dy >= stepY && Math.abs(dy) > Math.abs(dx)) {
          this.didSwipe = true;
          this.swipeStartY = event.clientY;
          this.emit('SOFT_DROP_START', 8);
        } else if (dy <= -stepY && Math.abs(dy) > Math.abs(dx) && !this.didSwipe) {
          this.didSwipe = true;
          this.swipeStartY = event.clientY;
          this.emit('ROTATE_CW', 14);
        }
      },
      { signal }
    );
    target.addEventListener(
      'pointerup',
      (event: PointerEvent) => {
        this.emit('SOFT_DROP_END', 0);
        if (this.pointerDownX !== null && this.pointerDownY !== null) {
          const totalDx = event.clientX - this.pointerDownX;
          const totalDy = event.clientY - this.pointerDownY;
          const elapsed = performance.now() - this.pointerDownTime;
          if (!this.didSwipe && Math.hypot(totalDx, totalDy) < 22 && elapsed < 350) {
            this.emit('ROTATE_CW', 14);
          } else if (totalDy > 95 && elapsed < 240 && Math.abs(totalDy) > Math.abs(totalDx) * 1.6) {
            this.emit('HARD_DROP', 24);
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
        this.emit('SOFT_DROP_END', 0);
        this.swipeStartX = null;
        this.swipeStartY = null;
        this.pointerDownX = null;
        this.pointerDownY = null;
      },
      { signal }
    );
  }
}
