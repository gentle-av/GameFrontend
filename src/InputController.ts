import { Direction } from './Types.js';

export class InputController {
  private onDirectionChange: (direction: Direction) => void;

  constructor(onDirectionChange: (direction: Direction) => void, dpadElement?: HTMLElement | null) {
    this.onDirectionChange = onDirectionChange;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event));
    if (dpadElement) {
      this.bindDpad(dpadElement);
    }
  }

  private bindDpad(dpadElement: HTMLElement): void {
    const validDirections: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
    const buttons = dpadElement.querySelectorAll<HTMLButtonElement>('[data-dir]');
    buttons.forEach(button => {
      button.addEventListener('pointerdown', (event: PointerEvent) => {
        event.preventDefault();
        const dir = button.dataset.dir as Direction | undefined;
        if (dir && validDirections.includes(dir)) {
          this.onDirectionChange(dir);
        }
      });
    });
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
      this.onDirectionChange(direction);
    }
  }
}
