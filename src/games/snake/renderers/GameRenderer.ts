import { Food } from '../core/Food.js';
import { Snake } from '../core/Snake.js';
import {
  FloatingPopup,
  LevelPalette,
  MovingWallWarning,
  Point,
  SnakeArtifact,
  SnakePortalPair
} from '../core/Types.js';
import { ArtifactRenderer } from './ArtifactRenderer.js';
import { BoardRenderer } from './BoardRenderer.js';
import { FoodRenderer } from './FoodRenderer.js';
import { GameOverRenderer } from './GameOverRenderer.js';
import { SnakeBodyRenderer } from './SnakeBodyRenderer.js';
import { SnakeHeadRenderer } from './SnakeHeadRenderer.js';

export class GameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tileCount: number;
  private gridSize: number;
  private logicalSize: number = 400;
  private biteTimer: number = 0;
  private boardRenderer: BoardRenderer;
  private artifactRenderer: ArtifactRenderer;
  private foodRenderer: FoodRenderer;
  private bodyRenderer: SnakeBodyRenderer;
  private headRenderer: SnakeHeadRenderer;
  private gameOverRenderer: GameOverRenderer;

  constructor(canvas: HTMLCanvasElement, gridSize: number) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D context unavailable');
    }
    this.ctx = context;
    this.gridSize = gridSize;
    this.tileCount = Math.round(this.logicalSize / gridSize);
    this.boardRenderer = new BoardRenderer();
    this.artifactRenderer = new ArtifactRenderer();
    this.foodRenderer = new FoodRenderer();
    this.bodyRenderer = new SnakeBodyRenderer();
    this.headRenderer = new SnakeHeadRenderer();
    this.gameOverRenderer = new GameOverRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  private setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displaySize = rect.width > 0 ? rect.width : this.logicalSize;
    const dpr = window.devicePixelRatio || 1;
    const pixelSize = Math.round(displaySize * dpr);
    if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
      this.canvas.width = pixelSize;
      this.canvas.height = pixelSize;
    }
    this.gridSize = pixelSize / this.tileCount;
  }

  public triggerBite(): void {
    this.biteTimer = 1;
  }

  public render(
    snake: Snake,
    food: Food,
    palette: LevelPalette,
    progress: number = 1,
    deathProgress: number = 0,
    level: number = 1,
    obstacles: Point[] = [],
    impactPoint: Point | null = null,
    score: number = 0,
    iceTiles: Point[] = [],
    portals: SnakePortalPair[] = [],
    burrows: Point[] = [],
    artifact: SnakeArtifact | null = null,
    popups: FloatingPopup[] = [],
    now: number = performance.now(),
    wrapWalls: boolean = false,
    wallWarning: MovingWallWarning | null = null,
    hasShield: boolean = false
  ): void {
    const isDead = deathProgress > 0 || impactPoint !== null;
    const visualLength = snake.getVisualLength(progress);
    this.ctx.save();
    this.applyImpactShake(deathProgress, isDead);
    this.boardRenderer.render(
      this.ctx,
      this.canvas.width,
      this.tileCount,
      this.gridSize,
      palette,
      level,
      visualLength,
      obstacles,
      wrapWalls
    );
    const foodPos = food.getPosition();
    const pulseDecay = isDead ? Math.max(0, 1 - deathProgress * 4) : 1;
    const phase = snake.getStepCount() + progress * pulseDecay;
    if (wallWarning) {
      this.artifactRenderer.renderWallWarning(this.ctx, wallWarning, this.gridSize, phase);
    }
    this.artifactRenderer.renderIce(this.ctx, iceTiles, this.gridSize, phase);
    this.artifactRenderer.renderBurrows(this.ctx, burrows, this.gridSize, phase);
    this.artifactRenderer.renderPortals(this.ctx, portals, this.gridSize, phase);
    this.foodRenderer.render(this.ctx, foodPos, this.gridSize, phase);
    if (artifact) {
      this.artifactRenderer.renderArtifact(this.ctx, artifact, this.gridSize, phase, now);
    }
    const points = snake.getInterpolatedSegments(progress);
    this.bodyRenderer.render(
      this.ctx,
      points,
      palette,
      this.gridSize,
      phase,
      visualLength,
      deathProgress
    );
    if (points.length > 0) {
      if (hasShield && !isDead) {
        const hx = (points[0].x + 0.5) * this.gridSize;
        const hy = (points[0].y + 0.5) * this.gridSize;
        const shieldR = this.gridSize * (0.72 + Math.sin(phase * 4) * 0.05);
        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(184, 187, 38, 0.85)';
        this.ctx.lineWidth = Math.max(1.8, this.gridSize * 0.08);
        this.ctx.beginPath();
        this.ctx.arc(hx, hy, shieldR, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.restore();
      }
      const mouthOpen = isDead
        ? Math.max(0.18, 0.78 * Math.max(0, 1 - deathProgress * 3.5))
        : this.calculateMouthOpenness(points[0], foodPos);
      this.headRenderer.render(
        this.ctx,
        points[0],
        snake.getDirection(),
        palette,
        this.gridSize,
        mouthOpen,
        phase,
        isDead,
        visualLength,
        deathProgress
      );
    }
    this.artifactRenderer.renderPopups(this.ctx, popups, this.gridSize, now);
    if (impactPoint && deathProgress < 0.24) {
      this.drawImpactEffect(impactPoint, deathProgress / 0.24);
    }
    if (isDead) {
      this.gameOverRenderer.render(
        this.ctx,
        this.canvas.width,
        this.gridSize,
        score,
        deathProgress
      );
    }
    this.ctx.restore();
    if (this.biteTimer > 0 && !isDead) {
      this.biteTimer = Math.max(0, this.biteTimer - 0.08);
    }
  }

  private applyImpactShake(deathProgress: number, isDead: boolean): void {
    if (!isDead || deathProgress >= 0.14) {
      return;
    }
    const intensity = (1 - deathProgress / 0.14) * this.gridSize * 0.42;
    const angle = deathProgress * 180;
    const dx = Math.cos(angle) * intensity;
    const dy = Math.sin(angle * 1.3) * intensity;
    this.ctx.translate(dx, dy);
  }

  private drawImpactEffect(impactPoint: Point, t: number): void {
    const half = this.gridSize / 2;
    const cx = impactPoint.x * this.gridSize + half;
    const cy = impactPoint.y * this.gridSize + half;
    const alpha = Math.max(0, 1 - t);
    const ease = 1 - Math.pow(1 - t, 3);
    this.ctx.save();
    const flash = this.ctx.createRadialGradient(
      cx,
      cy,
      0,
      cx,
      cy,
      this.gridSize * (1.2 + ease * 1.8)
    );
    flash.addColorStop(0, `rgba(251, 73, 52, ${alpha * 0.65})`);
    flash.addColorStop(0.5, `rgba(254, 128, 25, ${alpha * 0.3})`);
    flash.addColorStop(1, 'rgba(251, 73, 52, 0)');
    this.ctx.fillStyle = flash;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, this.gridSize * (1.2 + ease * 1.8), 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = `rgba(251, 241, 199, ${alpha * 0.9})`;
    this.ctx.lineWidth = Math.max(1.5, this.gridSize * 0.12 * (1 - t));
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, this.gridSize * (0.25 + ease * 1.35), 0, Math.PI * 2);
    this.ctx.stroke();
    const sparkCount = 8;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + 0.35;
      const innerR = this.gridSize * (0.2 + ease * 0.55);
      const outerR = innerR + this.gridSize * (0.45 * (1 - t * 0.5));
      this.ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(250, 189, 47, ${alpha})`
          : `rgba(251, 73, 52, ${alpha})`;
      this.ctx.lineWidth = Math.max(1.5, this.gridSize * 0.09);
      this.ctx.lineCap = 'round';
      this.ctx.beginPath();
      this.ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      this.ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  private calculateMouthOpenness(head: Point, foodPos: Point): number {
    const distance = Math.hypot(head.x - foodPos.x, head.y - foodPos.y);
    const proximityOpen = distance < 2.8 ? Math.max(0, 1 - distance / 2.8) : 0;
    const chompPhase = this.biteTimer > 0 ? Math.sin(this.biteTimer * Math.PI) : 0;
    return Math.min(1, Math.max(proximityOpen, chompPhase));
  }
}
