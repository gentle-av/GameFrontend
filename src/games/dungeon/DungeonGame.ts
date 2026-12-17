import { DungeonWorld } from './core/DungeonWorld.js';
import { DungeonAction } from './core/Types.js';
import { InputController } from './input/InputController.js';
import { GameRenderer } from './renderers/GameRenderer.js';

export class DungeonGame {
  private world: DungeonWorld;
  private renderer: GameRenderer;
  private hpElement: HTMLElement;
  private statsElement: HTMLElement;
  private floorElement: HTMLElement;
  private scoreElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private inputController: InputController | null = null;
  private rafId: number | null = null;
  private stepAnimStart: number = 0;
  private readonly stepAnimDurationMs: number = 135;
  private deathStartTime: number = 0;
  private readonly deathDurationMs: number = 4500;
  constructor(
    canvas: HTMLCanvasElement,
    hpElement: HTMLElement,
    statsElement: HTMLElement,
    floorElement: HTMLElement,
    scoreElement: HTMLElement,
    restartButton: HTMLButtonElement
  ) {
    this.hpElement = hpElement;
    this.statsElement = statsElement;
    this.floorElement = floorElement;
    this.scoreElement = scoreElement;
    this.restartButton = restartButton;
    this.world = new DungeonWorld();
    this.renderer = new GameRenderer(canvas, this.world.size);
    this.inputController = new InputController(action => this.handleAction(action), canvas);
    this.restartButton.addEventListener('click', () => this.start());
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputController?.destroy();
  }

  public start(): void {
    this.world.reset();
    this.stepAnimStart = 0;
    this.deathStartTime = 0;
    this.restartButton.classList.add('hidden');
    this.updateHud();
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }

  private frame(now: number): void {
    const moveProgress =
      this.stepAnimStart > 0
        ? Math.min(1, (now - this.stepAnimStart) / this.stepAnimDurationMs)
        : 1;
    const deathProgress =
      this.world.isGameOver() && this.deathStartTime > 0
        ? Math.min(1, (now - this.deathStartTime) / this.deathDurationMs)
        : 0;
    this.renderer.render(this.world, moveProgress, now, deathProgress);
    if (!this.world.isGameOver() || deathProgress < 1) {
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
    } else {
      this.rafId = null;
    }
  }

  private handleAction(action: DungeonAction): void {
    if (this.world.isGameOver()) {
      return;
    }
    const now = performance.now();
    const acted = this.world.performAction(action, now);
    if (!acted) {
      return;
    }
    this.stepAnimStart = now;
    this.updateHud();
    if (this.world.isGameOver()) {
      this.deathStartTime = now;
      this.restartButton.classList.remove('hidden');
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([45, 30, 85]);
      }
    }
  }

  private updateHud(): void {
    const player = this.world.getPlayer();
    const keyTag = player.hasKey ? ' • 🔑' : '';
    this.hpElement.textContent = ${ player.hp }/${player.maxHp};
    this.statsElement.textContent = ⚔${ player.atk } 🛡${ player.def }${ keyTag };
    this.floorElement.textContent = this.world.getFloor().toString();
    this.scoreElement.textContent = this.world.getScore().toString();
  }
}
