import { KeybindingsStore } from '../../settings/KeybindingsStore.js';
import { Board } from './core/Board.js';
import { LevelManager } from './core/LevelManager.js';
import { Tetromino } from './core/Tetromino.js';
import { ClearingLine, TetrominoType } from './core/Types.js';
import { InputController, TetrisAction } from './input/InputController.js';
import { GameRenderer } from './renderers/GameRenderer.js';

export class TetrisGame {
  private board: Board;
  private levelManager: LevelManager;
  private renderer: GameRenderer;
  private scoreElement: HTMLElement;
  private bestScoreElement: HTMLElement;
  private levelElement: HTMLElement;
  private linesElement: HTMLElement;
  private restartButton: HTMLButtonElement;
  private bestScore: number = 0;
  private inputController: InputController | null = null;
  private activePiece: Tetromino | null = null;
  private nextType: TetrominoType = 'T';
  private score: number = 0;
  private rafId: number | null = null;
  private lastDropTime: number = 0;
  private softDropping: boolean = false;
  private lockDelayStart: number | null = null;
  private readonly lockDelayMs: number = 420;
  private clearingLines: ClearingLine[] = [];
  private clearStartTime: number = 0;
  private readonly clearDurationMs: number = 320;
  private isGameOver: boolean = false;
  private deathStartTime: number = 0;
  private readonly deathDurationMs: number = 4000;
  private visualRotationOffset: number = 0;
  private rotationAnimStart: number = 0;
  private rotationAnimFrom: number = 0;
  private readonly rotationAnimDurationMs: number = 140;
  private isPaused: boolean = false;
  private onGameOverCallback?: (score: number, level: number, lines: number) => void;
  private onLevelStartCallback?: (isNewRun: boolean) => void;
  private lastFrameTime: number = 0;
  private holdType: TetrominoType | null = null;
  private canHold: boolean = true;
  private externalPaused: boolean = false;
  private userPaused: boolean = false;
  private onPauseChangeCallback?: (paused: boolean) => void;
  private keybindings?: KeybindingsStore;

  constructor(
    canvas: HTMLCanvasElement,
    nextCanvas: HTMLCanvasElement,
    holdCanvas: HTMLCanvasElement,
    scoreElement: HTMLElement,
    bestScoreElement: HTMLElement,
    levelElement: HTMLElement,
    linesElement: HTMLElement,
    restartButton: HTMLButtonElement,
    initialBestScore: number = 0,
    onGameOver?: (score: number, level: number, lines: number) => void,
    onLevelStart?: (isNewRun: boolean) => void,
    onPauseChange?: (paused: boolean) => void,
    keybindings?: KeybindingsStore
  ) {
    this.scoreElement = scoreElement;
    this.bestScoreElement = bestScoreElement;
    this.levelElement = levelElement;
    this.linesElement = linesElement;
    this.restartButton = restartButton;
    this.bestScore = initialBestScore;
    this.onGameOverCallback = onGameOver;
    this.onLevelStartCallback = onLevelStart;
    this.onPauseChangeCallback = onPauseChange;
    this.keybindings = keybindings;
    this.board = new Board();
    this.levelManager = new LevelManager();
    this.renderer = new GameRenderer(canvas, nextCanvas, holdCanvas);
    this.inputController = new InputController(
      action => this.handleAction(action),
      canvas,
      keybindings
    );
    this.restartButton.addEventListener('click', () => this.start());
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.bestScoreElement.textContent = this.bestScore.toString();
  }

  public setPaused(paused: boolean): void {
    if (this.externalPaused === paused) {
      return;
    }
    const wasPaused = this.isPaused;
    this.externalPaused = paused;
    this.syncPauseState(wasPaused);
  }

  private syncPauseState(wasPaused: boolean): void {
    const nextPaused = this.externalPaused || this.userPaused;
    if (wasPaused === nextPaused) {
      return;
    }
    this.isPaused = nextPaused;
    if (nextPaused) {
      this.inputController?.resetState();
      return;
    }
    if (!this.isGameOver) {
      const now = performance.now();
      this.lastDropTime = now;
      this.lastFrameTime = now;
      if (this.lockDelayStart !== null) {
        this.lockDelayStart = now;
      }
      if (this.clearingLines.length > 0) {
        this.clearStartTime = now;
      }
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputController?.destroy();
  }

  public start(): void {
    this.externalPaused = false;
    this.userPaused = false;
    this.isPaused = false;
    this.inputController?.resetState();
    this.board.reset();
    this.levelManager.reset();
    this.score = 0;
    this.holdType = null;
    this.canHold = true;
    this.softDropping = false;
    this.lockDelayStart = null;
    this.visualRotationOffset = 0;
    this.rotationAnimFrom = 0;
    this.clearingLines = [];
    this.isGameOver = false;
    this.deathStartTime = 0;
    this.restartButton.classList.add('hidden');
    this.nextType = this.levelManager.nextPieceType();
    this.spawnNextPiece();
    this.updateHud();
    this.onPauseChangeCallback?.(false);
    this.onLevelStartCallback?.(true);
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const now = performance.now();
    this.lastDropTime = now;
    this.lastFrameTime = now;
    this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
  }

  private frame(now: number): void {
    const dt = this.lastFrameTime > 0 ? Math.min(0.1, (now - this.lastFrameTime) / 1000) : 0;
    this.lastFrameTime = now;
    const phase = now / 1000;
    const pauseLabel = this.keybindings?.getLabel('tetris.pause') ?? 'P';
    if (this.isGameOver) {
      const deathProgress = Math.min(1, (now - this.deathStartTime) / this.deathDurationMs);
      this.renderer.render(
        this.board,
        null,
        this.nextType,
        this.holdType,
        false,
        0,
        0,
        phase,
        this.levelManager.getLevel(),
        this.score,
        [],
        0,
        deathProgress,
        false,
        pauseLabel
      );
      if (deathProgress < 1) {
        this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      } else {
        this.rafId = null;
      }
      return;
    }
    if (this.isPaused) {
      this.renderer.render(
        this.board,
        this.activePiece,
        this.nextType,
        this.holdType,
        !this.canHold,
        0,
        this.visualRotationOffset,
        phase,
        this.levelManager.getLevel(),
        this.score,
        this.clearingLines,
        0,
        0,
        this.userPaused,
        pauseLabel
      );
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      return;
    }
    this.inputController?.update(dt);
    if (this.clearingLines.length > 0) {
      const clearProgress = Math.min(1, (now - this.clearStartTime) / this.clearDurationMs);
      this.renderer.render(
        this.board,
        null,
        this.nextType,
        this.holdType,
        !this.canHold,
        0,
        0,
        phase,
        this.levelManager.getLevel(),
        this.score,
        this.clearingLines,
        clearProgress,
        0,
        false,
        pauseLabel
      );
      if (clearProgress >= 1) {
        this.finishLineClear(now);
      }
      this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
      return;
    }
    const interval = this.softDropping
      ? Math.min(55, this.levelManager.getDropInterval() * 0.14)
      : this.levelManager.getDropInterval();
    const elapsed = now - this.lastDropTime;
    if (elapsed >= interval) {
      this.lastTickTimeFix(now, elapsed, interval);
    }
    const fallProgress = (now - this.lastDropTime) / interval;
    this.updateRotationAnimation(now);
    this.renderer.render(
      this.board,
      this.activePiece,
      this.nextType,
      this.holdType,
      !this.canHold,
      fallProgress,
      this.visualRotationOffset,
      phase,
      this.levelManager.getLevel(),
      this.score,
      [],
      0,
      0,
      false,
      pauseLabel
    );
    this.rafId = requestAnimationFrame(nextNow => this.frame(nextNow));
  }

  private spawnPieceOfType(type: TetrominoType): boolean {
    const piece = new Tetromino(type, 3, -1);
    if (!this.board.isValidPosition(piece, 0, 1)) {
      this.endGame();
      return false;
    }
    piece.y = 0;
    this.activePiece = piece;
    this.lockDelayStart = null;
    this.visualRotationOffset = 0;
    this.rotationAnimFrom = 0;
    this.lastDropTime = performance.now();
    return true;
  }

  private lastTickTimeFix(now: number, elapsed: number, interval: number): void {
    this.lastDropTime = now - (elapsed % interval);
    this.stepDown(now);
  }

  private updateRotationAnimation(now: number): void {
    if (Math.abs(this.visualRotationOffset) <= 0.0001) {
      this.visualRotationOffset = 0;
      return;
    }
    const t = Math.min(1, (now - this.rotationAnimStart) / this.rotationAnimDurationMs);
    const ease = 1 - Math.pow(1 - t, 3);
    this.visualRotationOffset = this.rotationAnimFrom * (1 - ease);
  }

  private stepDown(now: number): void {
    if (!this.activePiece) {
      return;
    }
    if (this.board.isValidPosition(this.activePiece, 0, 1)) {
      this.activePiece.y += 1;
      this.lockDelayStart = null;
      if (this.softDropping) {
        this.addScore(1);
        this.updateHud();
      }
      return;
    }
    if (this.lockDelayStart === null) {
      this.lockDelayStart = now;
    } else if (now - this.lockDelayStart >= this.lockDelayMs) {
      this.lockActivePiece(now);
    }
  }

  private lockActivePiece(now: number): void {
    if (!this.activePiece) {
      return;
    }
    const lockedBlocks = this.board.lockPiece(this.activePiece);
    this.renderer.triggerHardDropImpact(lockedBlocks);
    this.lockDelayStart = null;
    const fullLines = this.board.findFullLines();
    if (fullLines.length > 0) {
      this.clearingLines = fullLines;
      this.clearStartTime = now;
      this.activePiece = null;
      return;
    }
    this.spawnNextPiece();
  }

  private finishLineClear(now: number): void {
    const prevLevel = this.levelManager.getLevel();
    const count = this.clearingLines.length;
    this.board.removeLines(this.clearingLines.map(line => line.y));
    this.addScore(this.levelManager.addClearedLines(count));
    this.clearingLines = [];
    this.lastDropTime = now;
    this.updateHud();
    if (this.levelManager.getLevel() > prevLevel) {
      this.onLevelStartCallback?.(false);
    }
    this.spawnNextPiece();
  }

  private spawnNextPiece(): void {
    const incoming = this.nextType;
    this.nextType = this.levelManager.nextPieceType();
    this.canHold = true;
    this.spawnPieceOfType(incoming);
  }

  private holdActivePiece(): void {
    if (!this.activePiece || !this.canHold) {
      return;
    }
    const currentType = this.activePiece.type;
    const savedType = this.holdType;
    this.holdType = currentType;
    this.canHold = false;
    if (savedType === null) {
      const incoming = this.nextType;
      this.nextType = this.levelManager.nextPieceType();
      this.spawnPieceOfType(incoming);
    } else {
      this.spawnPieceOfType(savedType);
    }
  }

  private handleAction(action: TetrisAction): void {
    if (this.externalPaused) {
      return;
    }
    if (action === 'RESTART') {
      this.start();
      return;
    }
    if (action === 'PAUSE') {
      if (!this.isGameOver) {
        const wasPaused = this.isPaused;
        this.userPaused = !this.userPaused;
        this.syncPauseState(wasPaused);
        this.onPauseChangeCallback?.(this.userPaused);
      }
      return;
    }
    if (this.isPaused) {
      return;
    }
    if (this.isGameOver) {
      if (action === 'HARD_DROP') {
        this.start();
      }
      return;
    }
    if (this.clearingLines.length > 0 || !this.activePiece) {
      return;
    }
    if (action === 'LEFT') {
      if (this.board.isValidPosition(this.activePiece, -1, 0)) {
        this.activePiece.x -= 1;
        this.lockDelayStart = null;
      }
    } else if (action === 'RIGHT') {
      if (this.board.isValidPosition(this.activePiece, 1, 0)) {
        this.activePiece.x += 1;
        this.lockDelayStart = null;
      }
    } else if (action === 'ROTATE_CW') {
      this.tryRotate(1);
    } else if (action === 'ROTATE_CCW') {
      this.tryRotate(-1);
    } else if (action === 'HOLD') {
      this.holdActivePiece();
    } else if (action === 'SOFT_DROP_START') {
      this.softDropping = true;
    } else if (action === 'SOFT_DROP_END') {
      this.softDropping = false;
    } else if (action === 'HARD_DROP') {
      const targetY = this.board.getGhostY(this.activePiece);
      const distance = Math.max(0, targetY - this.activePiece.y);
      this.activePiece.y = targetY;
      this.addScore(distance * 2);
      this.updateHud();
      this.lockActivePiece(performance.now());
    }
  }

  private tryRotate(dir: number): void {
    if (!this.activePiece) {
      return;
    }
    const nextRot = ((this.activePiece.rotation + dir) % 4 + 4) % 4;
    const kicks = [0, -1, 1, -2, 2];
    for (const kickX of kicks) {
      if (this.board.isValidPosition(this.activePiece, kickX, 0, nextRot)) {
        this.activePiece.x += kickX;
        this.activePiece.rotation = nextRot;
        this.lockDelayStart = null;
        this.rotationAnimFrom = this.visualRotationOffset - dir * (Math.PI / 2);
        this.visualRotationOffset = this.rotationAnimFrom;
        this.rotationAnimStart = performance.now();
        return;
      }
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  private updateHud(): void {
    this.scoreElement.textContent = this.score.toString();
    this.bestScoreElement.textContent = this.bestScore.toString();
    this.levelElement.textContent = this.levelManager.getLevel().toString();
    this.linesElement.textContent = this.levelManager.getLines().toString();
  }

  private endGame(): void {
    this.isGameOver = true;
    this.deathStartTime = performance.now();
    this.activePiece = null;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([50, 30, 90]);
    }
    this.restartButton.classList.remove('hidden');
    this.onGameOverCallback?.(
      this.score,
      this.levelManager.getLevel(),
      this.levelManager.getLines()
    );
  }
}
