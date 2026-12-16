import { Direction } from './Types.js';

export class InputController {
  private onDirectionChange: (direction: Direction) => void;

  constructor(onDirectionChange: (direction: Direction) => void) {
    this.onDirectionChange = onDirectionChange;
    window.addEventListener('keydown', (event: KeyboardEvent) => this.handleKeyDown(event));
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
