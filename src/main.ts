import { GameRegistry } from './portal/GameRegistry.js';
import { PortalApp } from './portal/PortalApp.js';
import { SnakeModule } from './games/snake/SnakeModule.js';
import { TetrisModule } from './games/tetris/TetrisModule.js';
import { DungeonModule } from './games/dungeon/DungeonModule.js';

function bindAutoHideScrollbars(): void {
  const timers = new WeakMap<HTMLElement, number>();
  window.addEventListener(
    'scroll',
    (event: Event) => {
      const target =
        event.target === document ? document.documentElement : (event.target as HTMLElement | null);
      if (!target || !target.classList) {
        return;
      }
      target.classList.add('is-scrolling');
      const existing = timers.get(target);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      const timerId = window.setTimeout(() => {
        target.classList.remove('is-scrolling');
        timers.delete(target);
      }, 700);
      timers.set(target, timerId);
    },
    true
  );
}

function bootstrap(): void {
  bindAutoHideScrollbars();
  const lobby = document.getElementById('portal-lobby');
  const modal = document.getElementById('game-modal');
  const modalTitle = document.getElementById('game-modal-title');
  const stage = document.getElementById('portal-stage');
  const closeBtn = document.getElementById('game-modal-close') as HTMLButtonElement | null;
  if (!lobby || !modal || !modalTitle || !stage || !closeBtn) {
    return;
  }
  const registry = new GameRegistry();
  registry.register(new SnakeModule());
  registry.register(new TetrisModule());
  registry.register(new DungeonModule());
  const portal = new PortalApp(registry, lobby, modal, modalTitle, stage, closeBtn);
  portal.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
