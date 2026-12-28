import { KeybindingsStore } from '../../settings/KeybindingsStore.js';
import { DungeonAudio } from './audio/DungeonAudio.js';
import { DungeonWorld } from './core/DungeonWorld.js';
import { getHeroPreset } from './core/HeroPresets.js';
import { InputController } from './input/InputController.js';
import { GameRenderer } from './renderers/GameRenderer.js';
import { PlayerRenderer } from './renderers/PlayerRenderer.js';
import { DungeonAction, DungeonLogEntry, HeroClassId } from './core/Types.js';

export interface DungeonDeathModalElements {
  overlay: HTMLElement;
  canvas: HTMLCanvasElement;
  titleElement: HTMLElement;
  subtitleElement: HTMLElement;
  floorsElement: HTMLElement;
  killsElement: HTMLElement;
  trapsElement: HTMLElement;
  scoreElement: HTMLElement;
  restartButton: HTMLButtonElement;
  changeHeroButton: HTMLButtonElement;
}

export class DungeonGame {
  private world: DungeonWorld;
  private renderer: GameRenderer;
  private hudElement: HTMLElement;
  private hpElement: HTMLElement;
  private statsElement: HTMLElement;
  private floorElement: HTMLElement;
  private timerBoxElement: HTMLElement;
  private timerElement: HTMLElement;
  private scoreElement: HTMLElement;
  private bestScoreElement: HTMLElement;
  private deathModal: DungeonDeathModalElements;
  private portraitRenderer: PlayerRenderer = new PlayerRenderer();
  private onGameOverCallback?: (score: number, floor: number) => void;
  private onChangeHeroRequested?: () => void;
  private bestScore: number = 0;
  private inputController: InputController | null = null;
  private rafId: number | null = null;
  private lastFrameTime: number = 0;
  private lastShownSecond: number = -1;
  private stepAnimStart: number = 0;
  private readonly stepAnimDurationMs: number = 135;
  private deathStartTime: number = 0;
  private readonly deathDurationMs: number = 1200;
  private descentStartTime: number = 0;
  private readonly descentDurationMs: number = 360;
  private isPaused: boolean = false;
  private audio: DungeonAudio | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    hudElement: HTMLElement,
    hpElement: HTMLElement,
    statsElement: HTMLElement,
    floorElement: HTMLElement,
    timerBoxElement: HTMLElement,
    timerElement: HTMLElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    deathModal: DungeonDeathModalElements,
    initialBestScore: number = 0,
    onGameOver?: (score: number, floor: number) => void,
    onChangeHero?: () => void,
    audio: DungeonAudio | null = null,
    keybindings?: KeybindingsStore
  ) {
    this.hudElement = hudElement;
    this.hpElement = hpElement;
    this.statsElement = statsElement;
    this.floorElement = floorElement;
    this.timerBoxElement = timerBoxElement;
    this.timerElement = timerElement;
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.deathModal = deathModal;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.onChangeHeroRequested = onChangeHero;
    this.audio = audio;
    this.world = new DungeonWorld(audio);
    this.renderer = new GameRenderer(canvas, this.world.cols, this.world.rows);
    this.inputController = new InputController(
      action => this.handleAction(action),
      canvas,
      (factor, reset) => this.renderer.adjustZoom(factor, reset),
      () => {
        if (!this.isPaused && this.world.isGameOver()) {
          this.start();
        }
      },
      keybindings
    );
    this.deathModal.restartButton.addEventListener('click', () => this.start());
    this.deathModal.changeHeroButton.addEventListener('click', () => {
      this.deathModal.overlay.classList.add('hidden');
      this.onChangeHeroRequested?.();
    });
  }

  public getEventLog(): DungeonLogEntry[] {
    return this.world.getEventLog();
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.bestScoreElement.textContent = this.bestScore.toString();
  }

  public setAudio(audio: DungeonAudio | null): void {
    this.audio = audio;
    this.world.setAudio(audio);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!paused) {
      this.lastFrameTime = performance.now();
    }
    this.audio?.setPaused(paused);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputController?.destroy();
  }

  public start(heroClass?: HeroClassId): void {
    if (heroClass) {
      this.world.setHeroClass(heroClass);
    }
    this.world.reset();
    this.stepAnimStart = 0;
    this.deathStartTime = 0;
    this.descentStartTime = 0;
    this.deathModal.overlay.classList.add('hidden');
    this.updateHud();
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(now => this.frame(now));
  }

  private frame(now: number): void {
    const dtMs = this.lastFrameTime > 0 ? Math.min(100, Math.max(0, now - this.lastFrameTime)) : 0;
    this.lastFrameTime = now;
    if (!this.isPaused && !this.world.isGameOver() && this.descentStartTime === 0) {
      if (this.world.updateTimer(dtMs, now)) {
        this.triggerHeroDeath(now);
      } else if (this.world.isTimedFloor()) {
        const sec = this.world.getTimeLeftSeconds();
        if (sec !== this.lastShownSecond) {
          this.updateTimerDisplay();
        }
      }
    }
    const moveProgress =
      this.stepAnimStart > 0
        ? Math.min(1, (now - this.stepAnimStart) / this.stepAnimDurationMs)
        : 1;
    let descentProgress = 0;
    if (this.descentStartTime > 0) {
      const descentDelay = this.stepAnimDurationMs * 0.55;
      const elapsedAfterStep = Math.max(0, now - this.descentStartTime - descentDelay);
      descentProgress = Math.min(1, elapsedAfterStep / this.descentDurationMs);
      if (descentProgress >= 1) {
        this.descentStartTime = 0;
        this.stepAnimStart = 0;
        this.world.completeFloorDescent(now);
        this.updateHud();
        descentProgress = 0;
      }
    }
    const deathProgress =
      this.world.isGameOver() && this.deathStartTime > 0
        ? Math.min(1, (now - this.deathStartTime) / this.deathDurationMs)
        : 0;
    this.renderer.render(this.world, moveProgress, now, deathProgress, descentProgress);
    if (!this.world.isGameOver() || deathProgress < 1) {
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
    } else {
      this.rafId = null;
    }
  }

  private handleAction(action: DungeonAction): void {
    if (this.isPaused || this.world.isGameOver() || this.descentStartTime > 0) {
      return;
    }
    this.audio?.init();
    const now = performance.now();
    const acted = this.world.performAction(action, now);
    if (!acted) {
      return;
    }
    this.stepAnimStart = now;
    if (this.world.isReadyToDescend()) {
      this.descentStartTime = now;
      this.audio?.playSfx('stairs', 0.9);
      this.audio?.fadeOutMusic(0.5);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([15, 25, 20]);
      }
    }
    this.updateHud();
    if (this.world.isGameOver()) {
      this.triggerHeroDeath(now);
    }
  }

  private triggerHeroDeath(now: number): void {
    if (this.deathStartTime > 0) {
      return;
    }
    this.deathStartTime = now;
    this.updateHud();
    this.audio?.fadeOutMusic(1.2);
    this.audio?.playSfx('hero_death', 0.95);
    this.showDeathSummaryModal();
    this.onGameOverCallback?.(this.world.getScore(), this.world.getFloor());
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([45, 30, 85]);
    }
  }

  private showDeathSummaryModal(): void {
    const summary = this.world.getRunSummary();
    const preset = getHeroPreset(summary.heroClass);
    const causeText =
      summary.deathReason === 'TIME'
        ? 'Время истекло на ' + summary.currentFloor + '-м этаже'
        : preset.name + ' пал в бою на ' + summary.currentFloor + '-м этаже';
    this.deathModal.titleElement.textContent = 'Герой повержен';
    this.deathModal.subtitleElement.textContent = causeText;
    this.deathModal.floorsElement.textContent = summary.floorsCleared.toString();
    this.deathModal.killsElement.textContent = summary.enemiesKilled.toString();
    this.deathModal.trapsElement.textContent = summary.trapsPassed.toString();
    this.deathModal.scoreElement.textContent = summary.score.toString();
    this.deathModal.overlay.classList.remove('hidden');
    const rect = this.deathModal.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round((rect.width > 0 ? rect.width : 280) * dpr);
    const height = Math.round((rect.height > 0 ? rect.height : 140) * dpr);
    this.deathModal.canvas.width = width;
    this.deathModal.canvas.height = height;
    const ctx = this.deathModal.canvas.getContext('2d');
    if (ctx) {
      this.portraitRenderer.renderDeathPortrait(ctx, summary.heroClass, width, height);
    }
  }

  private updateHud(): void {
    const player = this.world.getPlayer();
    const currentScore = this.world.getScore();
    if (currentScore > this.bestScore) {
      this.bestScore = currentScore;
    }
    const exitKeyTag = player.hasKey ? ' • 🔑' : '';
    const gateKeyTag = player.gateKeys > 0 ? ' • 🗝' + player.gateKeys : '';
    this.hpElement.textContent = player.hp + '/' + player.maxHp;
    const hpBox = this.hpElement.parentElement;
    if (hpBox) {
      const ratio = player.maxHp > 0 ? player.hp / player.maxHp : 0;
      hpBox.classList.toggle('dungeon-stat-hp-high', ratio > 0.6);
      hpBox.classList.toggle('dungeon-stat-hp-mid', ratio > 0.3 && ratio <= 0.6);
      hpBox.classList.toggle('dungeon-stat-hp-urgent', player.hp > 0 && ratio <= 0.3);
    }
    this.statsElement.textContent = '⚔' + player.atk + ' 🛡' + player.def + gateKeyTag + exitKeyTag;
    this.floorElement.textContent = this.world.getFloor().toString();
    this.scoreElement.textContent = currentScore.toString();
    this.bestScoreElement.textContent = this.bestScore.toString();
    const wasTimed = !this.timerBoxElement.classList.contains('hidden');
    const isTimed = this.world.isTimedFloor();
    this.hudElement.classList.toggle('dungeon-hud-timed', isTimed);
    this.timerBoxElement.classList.toggle('hidden', !isTimed);
    if (isTimed) {
      if (!wasTimed) {
        this.timerBoxElement.classList.remove('dungeon-stat-timer-alert');
        void this.timerBoxElement.offsetWidth;
        this.timerBoxElement.classList.add('dungeon-stat-timer-alert');
      }
      this.updateTimerDisplay(false);
    } else {
      this.lastShownSecond = -1;
      this.timerBoxElement.classList.remove('dungeon-stat-timer-urgent', 'dungeon-stat-timer-alert');
    }
  }

  private updateTimerDisplay(withTickSound: boolean = true): void {
    const sec = this.world.getTimeLeftSeconds();
    this.lastShownSecond = sec;
    this.timerElement.textContent = sec + 'с';
    this.timerBoxElement.classList.toggle('dungeon-stat-timer-urgent', sec <= 15 && sec > 0);
    if (withTickSound && sec > 0 && sec <= 10) {
      this.audio?.playTimerTick(sec <= 3);
    }
  }
}
