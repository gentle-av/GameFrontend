import { KeybindingsStore } from '../../../settings/KeybindingsStore.js';
import { Direction } from '../core/Types.js';

export class InputController {
  private onDirectionChange: (direction: Direction) => void;
  private swipeStartX: number | null = null;
  private swipeStartY: number | null = null;
  private readonly swipeThreshold: number = 24;
  private abortController: AbortController = new AbortController();
  private keybindings?: KeybindingsStore;

  constructor(
    onDirectionChange: (direction: Direction) => void,
    swipeTarget?: HTMLElement | null,
    onRestart?: () => void,
    keybindings?: KeybindingsStore
  ) {
    this.onDirectionChange = onDirectionChange;
    this.keybindings = keybindings;
    const { signal } = this.abortController;
    window.addEventListener(
      'keydown',
      (event: KeyboardEvent) => {
        if (event.key === 'Enter' && onRestart) {
          event.preventDefault();
          onRestart();
          return;
        }
        this.handleKeyDown(event);
      },
      { signal }
    );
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

  private bindSwipe(target: HTMLElement, signal: AbortSignal): void {
    target.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        this.swipeStartX = event.clientX;
        this.swipeStartY = event.clientY;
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

  private handleKeyDown(event: KeyboardEvent): void {
    const upCode = this.keybindings?.getCode('global.up') ?? 'KeyK';
    const downCode = this.keybindings?.getCode('global.down') ?? 'KeyJ';
    const leftCode = this.keybindings?.getCode('global.left') ?? 'KeyH';
    const rightCode = this.keybindings?.getCode('global.right') ?? 'KeyL';
    let direction: Direction | null = null;
    if (event.code === upCode) {
      direction = 'UP';
    } else if (event.code === downCode) {
      direction = 'DOWN';
    } else if (event.code === leftCode) {
      direction = 'LEFT';
    } else if (event.code === rightCode) {
      direction = 'RIGHT';
    }
    if (direction) {
      event.preventDefault();
      this.onDirectionChange(direction);
    }
  }
}
