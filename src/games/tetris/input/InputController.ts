export type TetrisAction =
  | 'LEFT'
  | 'RIGHT'
  | 'SOFT_DROP_START'
  | 'SOFT_DROP_END'
  | 'HARD_DROP'
  | 'ROTATE_CW'
  | 'ROTATE_CCW'
  | 'HOLD'
  | 'PAUSE'
  | 'RESTART';

export class InputController {
  private onAction: (action: TetrisAction) => void;
  private canvas: HTMLCanvasElement;
  private dasDirection: 'LEFT' | 'RIGHT' | null = null;
  private dasTimer: number = 0;
  private arrTimer: number = 0;
  private readonly dasDelay: number = 0.14;
  private readonly arrInterval: number = 0.04;
  private softDropActive: boolean = false;
  private touchActive: boolean = false;
  private touchMoved: boolean = false;
  private touchStartX: number = 0;
  private touchStartY: number = 0;
  private touchLastX: number = 0;
  private touchLastY: number = 0;
  private touchStartTime: number = 0;
  private readonly keyDownHandler: (e: KeyboardEvent) => void;
  private readonly keyUpHandler: (e: KeyboardEvent) => void;
  private readonly touchStartHandler: (e: TouchEvent) => void;
  private readonly touchMoveHandler: (e: TouchEvent) => void;
  private readonly touchEndHandler: (e: TouchEvent) => void;

  constructor(onAction: (action: TetrisAction) => void, canvas: HTMLCanvasElement) {
    this.onAction = onAction;
    this.canvas = canvas;
    this.keyDownHandler = (e: KeyboardEvent) => this.handleKeyDown(e);
    this.keyUpHandler = (e: KeyboardEvent) => this.handleKeyUp(e);
    this.touchStartHandler = (e: TouchEvent) => this.handleTouchStart(e);
    this.touchMoveHandler = (e: TouchEvent) => this.handleTouchMove(e);
    this.touchEndHandler = (e: TouchEvent) => this.handleTouchEnd(e);
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    this.canvas.addEventListener('touchstart', this.touchStartHandler, { passive: false });
    this.canvas.addEventListener('touchmove', this.touchMoveHandler, { passive: false });
    this.canvas.addEventListener('touchend', this.touchEndHandler, { passive: false });
    this.canvas.addEventListener('touchcancel', this.touchEndHandler, { passive: false });
  }

  public isSoftDropActive(): boolean {
    return this.softDropActive;
  }

  public resetState(): void {
    this.dasDirection = null;
    this.dasTimer = 0;
    this.arrTimer = 0;
    if (this.softDropActive) {
      this.softDropActive = false;
      this.onAction('SOFT_DROP_END');
    }
    this.touchActive = false;
  }

  public update(dt: number): void {
    if (this.dasDirection !== null) {
      this.dasTimer += dt;
      if (this.dasTimer >= this.dasDelay) {
        this.arrTimer += dt;
        while (this.arrTimer >= this.arrInterval) {
          this.arrTimer -= this.arrInterval;
          this.onAction(this.dasDirection);
        }
      }
    }
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    this.canvas.removeEventListener('touchstart', this.touchStartHandler);
    this.canvas.removeEventListener('touchmove', this.touchMoveHandler);
    this.canvas.removeEventListener('touchend', this.touchEndHandler);
    this.canvas.removeEventListener('touchcancel', this.touchEndHandler);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'KeyH' ||
      code === 'KeyL' ||
      code === 'KeyJ' ||
      code === 'KeyK' ||
      code === 'KeyX' ||
      code === 'KeyZ' ||
      code === 'KeyU' ||
      code === 'ControlLeft' ||
      code === 'KeyC' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'Space' ||
      code === 'Enter' ||
      code === 'KeyP' ||
      code === 'KeyR'
    ) {
      e.preventDefault();
    }
    switch (code) {
      case 'KeyH':
        if (!e.repeat) {
          this.onAction('LEFT');
          this.dasDirection = 'LEFT';
          this.dasTimer = 0;
          this.arrTimer = 0;
        }
        break;
      case 'KeyL':
        if (!e.repeat) {
          this.onAction('RIGHT');
          this.dasDirection = 'RIGHT';
          this.dasTimer = 0;
          this.arrTimer = 0;
        }
        break;
      case 'KeyJ':
        if (!this.softDropActive) {
          this.softDropActive = true;
          this.onAction('SOFT_DROP_START');
        }
        break;
      case 'KeyK':
      case 'KeyX':
      case 'Space':
        if (!e.repeat) {
          this.onAction('ROTATE_CW');
        }
        break;
      case 'KeyZ':
      case 'KeyU':
      case 'ControlLeft':
        if (!e.repeat) {
          this.onAction('ROTATE_CCW');
        }
        break;
      case 'KeyC':
      case 'ShiftLeft':
      case 'ShiftRight':
        if (!e.repeat) {
          this.onAction('HOLD');
        }
        break;
      case 'Enter':
        if (!e.repeat) {
          this.onAction('HARD_DROP');
        }
        break;
      case 'KeyP':
        if (!e.repeat) {
          this.onAction('PAUSE');
        }
        break;
      case 'KeyR':
        if (!e.repeat) {
          this.onAction('RESTART');
        }
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    switch (e.code) {
      case 'KeyH':
        if (this.dasDirection === 'LEFT') {
          this.dasDirection = null;
          this.dasTimer = 0;
        }
        break;
      case 'KeyL':
        if (this.dasDirection === 'RIGHT') {
          this.dasDirection = null;
          this.dasTimer = 0;
        }
        break;
      case 'KeyJ':
        if (this.softDropActive) {
          this.softDropActive = false;
          this.onAction('SOFT_DROP_END');
        }
        break;
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    e.preventDefault();
    if (e.touches.length === 0) {
      return;
    }
    const t = e.touches[0];
    this.touchActive = true;
    this.touchMoved = false;
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
    this.touchLastX = t.clientX;
    this.touchLastY = t.clientY;
    this.touchStartTime = performance.now();
  }

  private handleTouchMove(e: TouchEvent): void {
    e.preventDefault();
    if (!this.touchActive || e.touches.length === 0) {
      return;
    }
    const t = e.touches[0];
    const rect = this.canvas.getBoundingClientRect();
    const cellPx = Math.max(16, rect.width / 10);
    const dx = t.clientX - this.touchLastX;
    const dy = t.clientY - this.touchLastY;
    if (Math.abs(dx) >= cellPx * 0.85) {
      const steps = Math.trunc(dx / (cellPx * 0.85));
      for (let i = 0; i < Math.abs(steps); i++) {
        this.onAction(steps < 0 ? 'LEFT' : 'RIGHT');
      }
      this.touchLastX += steps * cellPx * 0.85;
      this.touchMoved = true;
    }
    if (dy > cellPx * 0.85) {
      if (!this.softDropActive) {
        this.softDropActive = true;
        this.onAction('SOFT_DROP_START');
      }
      this.touchLastY = t.clientY;
      this.touchMoved = true;
    }
  }

  private handleTouchEnd(e: TouchEvent): void {
    e.preventDefault();
    if (!this.touchActive) {
      return;
    }
    this.touchActive = false;
    if (this.softDropActive) {
      this.softDropActive = false;
      this.onAction('SOFT_DROP_END');
    }
    const changed = e.changedTouches[0];
    if (!changed) {
      return;
    }
    const totalDx = changed.clientX - this.touchStartX;
    const totalDy = changed.clientY - this.touchStartY;
    const elapsed = performance.now() - this.touchStartTime;
    if (totalDy < -28 && Math.abs(totalDy) > Math.abs(totalDx) * 1.15) {
      this.onAction('ROTATE_CW');
      return;
    }
    if (totalDy > 50 && elapsed < 260 && Math.abs(totalDy) > Math.abs(totalDx) * 1.4) {
      this.onAction('HARD_DROP');
      return;
    }
    if (!this.touchMoved && Math.hypot(totalDx, totalDy) < 16) {
      this.onAction('ROTATE_CW');
    }
  }
}
