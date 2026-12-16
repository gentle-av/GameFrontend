import { Direction } from '../core/Types.js';

export class InputController {
  private onDirectionChange: (direction: Direction) => void;
  private dpadElement: HTMLElement | null = null;
  private activeDpadDir: Direction | null = null;
  private isDpadSliding: boolean = false;
  private swipeStartX: number | null = null;
  private swipeStartY: number | null = null;
  private readonly swipeThreshold: number = 24;
  private abortController: AbortController = new AbortController();

  constructor(
    onDirectionChange: (direction: Direction) => void,
    dpadElement?: HTMLElement | null,
    swipeTarget?: HTMLElement | null
  ) {
    this.onDirectionChange = onDirectionChange;
    const { signal } = this.abortController;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event), {
      signal
    });
    if (dpadElement) {
      this.dpadElement = dpadElement;
      this.bindDpadSlide(dpadElement, signal);
    }
    if (swipeTarget) {
      this.bindSwipe(swipeTarget, signal);
    }
  }

  public destroy(): void {
    this.abortController.abort();
  }

  private emitDirection(direction: Direction): void {
    this.onDirectionChange(direction);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  }

  private bindDpadSlide(dpadElement: HTMLElement, signal: AbortSignal): void {
    const updateFromPoint = (clientX: number, clientY: number): void => {
      const target = document.elementFromPoint(clientX, clientY);
      const button = target?.closest<HTMLButtonElement>('[data-dir]');
      const dir = button?.dataset.dir as Direction | undefined;
      if (dir && this.isValidDirection(dir)) {
        if (this.activeDpadDir !== dir) {
          this.activeDpadDir = dir;
          this.highlightButton(dir);
          this.emitDirection(dir);
        }
      } else {
        this.activeDpadDir = null;
        this.highlightButton(null);
      }
    };
    const stopSlide = (): void => {
      this.isDpadSliding = false;
      this.activeDpadDir = null;
      this.highlightButton(null);
    };
    dpadElement.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        event.preventDefault();
        this.isDpadSliding = true;
        updateFromPoint(event.clientX, event.clientY);
      },
      { signal }
    );
    window.addEventListener(
      'pointermove',
      (event: PointerEvent) => {
        if (!this.isDpadSliding) {
          return;
        }
        updateFromPoint(event.clientX, event.clientY);
      },
      { signal }
    );
    window.addEventListener('pointerup', stopSlide, { signal });
    window.addEventListener('pointercancel', stopSlide, { signal });
  }

  private highlightButton(activeDir: Direction | null): void {
    if (!this.dpadElement) {
      return;
    }
    const buttons = this.dpadElement.querySelectorAll<HTMLButtonElement>('[data-dir]');
    buttons.forEach(btn => {
      if (btn.dataset.dir === activeDir) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  private bindSwipe(target: HTMLElement, signal: AbortSignal): void {
    target.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        if (this.isDpadSliding) {
          return;
        }
        this.swipeStartX = event.clientX;
        this.swipeStartY = event.clientY;
      },
      { signal }
    );
    target.addEventListener(
      'pointermove',
      (event: PointerEvent) => {
        if (this.swipeStartX === null || this.swipeStartY === null || this.isDpadSliding) {
          return;
        }
        const dx = event.clientX - this.swipeStartX;
        const dy = event.clientY - this.swipeStartY;
        if (Math.hypot(dx, dy) < this.swipeThreshold) {
          return;
        }
        const direction: Direction =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';
        this.swipeStartX = event.clientX;
        this.swipeStartY = event.clientY;
        this.emitDirection(direction);
      },
      { signal }
    );
    const resetSwipe = (): void => {
      this.swipeStartX = null;
      this.swipeStartY = null;
    };
    target.addEventListener('pointerup', resetSwipe, { signal });
    target.addEventListener('pointercancel', resetSwipe, { signal });
  }

  private isValidDirection(value: string): value is Direction {
    return value === 'UP' || value === 'DOWN' || value === 'LEFT' || value === 'RIGHT';
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const keyMap: Record<string, Direction> = {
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
      event.preventDefault();
      this.onDirectionChange(direction);
    }
  }
}
