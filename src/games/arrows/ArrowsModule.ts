import { ArrowsWorld } from './core/ArrowsWorld.js';
import { FloatingHint } from './core/Types.js';
import { ArrowBodyRenderer } from './renderers/ArrowBodyRenderer.js';
import { ArrowsBoardRenderer } from './renderers/ArrowsBoardRenderer.js';
import { PortalRenderer } from './renderers/PortalRenderer.js';

export class ArrowsGameRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize: number = 32;
  private boardRenderer: ArrowsBoardRenderer;
  private arrowRenderer: ArrowBodyRenderer;
  private portalRenderer: PortalRenderer;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D context unavailable');
    }
    this.ctx = context;
    this.boardRenderer = new ArrowsBoardRenderer();
    this.arrowRenderer = new ArrowBodyRenderer();
    this.portalRenderer = new PortalRenderer();
    this.setupResolution();
    window.addEventListener('resize', () => this.setupResolution());
  }

  private setupResolution(): void {
    const rect = this.canvas.getBoundingClientRect();
    const displaySize = rect.width > 0 ? rect.width : 420;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixelSize = Math.round(displaySize * dpr);
    if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
      this.canvas.width = pixelSize;
      this.canvas.height = pixelSize;
    }
  }

  public render(world: ArrowsWorld, now: number, deathProgress: number): void {
    const gridSize = world.getGridSize();
    this.cellSize = this.canvas.width / gridSize;
    const phase = now / 1000;
    this.ctx.save();
    if (deathProgress > 0 && deathProgress < 0.14) {
      const intensity = (1 - deathProgress / 0.14) * this.cellSize * 0.35;
      this.ctx.translate(
        Math.cos(deathProgress * 180) * intensity,
        Math.sin(deathProgress * 220) * intensity
      );
    }
    this.boardRenderer.render(
      this.ctx,
      this.canvas.width,
      gridSize,
      this.cellSize,
      world.getLevel()
    );
    this.portalRenderer.render(this.ctx, world.getPortals(), this.cellSize, phase);
    const arrows = world.getArrows();
    for (let i = 0; i < arrows.length; i++) {
      const arrow = arrows[i];
      const segments = world.getRenderSegments(arrow);
      this.arrowRenderer.render(this.ctx, arrow, segments, this.cellSize, phase, deathProgress);
    }
    this.renderHints(world.getHints(), now);
    if (deathProgress > 0) {
      this.renderGameOver(
        world.getLevel(),
        world.getScore(),
        world.getDeathReason(),
        deathProgress
      );
    }
    this.ctx.restore();
  }

  private renderHints(hints: FloatingHint[], now: number): void {
    if (hints.length === 0) {
      return;
    }
    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    const fontSize = Math.max(12, Math.round(this.cellSize * 0.48));
    this.ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
    this.ctx.lineWidth = Math.max(2.5, this.cellSize * 0.1);
    this.ctx.strokeStyle = '#1d2021';
    for (let i = 0; i < hints.length; i++) {
      const hint = hints[i];
      const t = Math.min(1, Math.max(0, (now - hint.startTime) / hint.durationMs));
      const cx = (hint.x + 0.5) * this.cellSize;
      const cy = (hint.y + 0.3 - t * 0.9) * this.cellSize;
      this.ctx.globalAlpha = 1 - t * t;
      this.ctx.strokeText(hint.text, cx, cy);
      this.ctx.fillStyle = hint.color;
      this.ctx.fillText(hint.text, cx, cy);
    }
    this.ctx.restore();
  }

  private renderGameOver(
    level: number,
    score: number,
    reason: 'LIVES' | 'TIME' | null,
    deathProgress: number
  ): void {
    const appear = Math.min(1, deathProgress / 0.16);
    if (appear <= 0) {
      return;
    }
    const ease = 1 - Math.pow(1 - appear, 3);
    const slam =
      appear < 0.7 ? 1.18 - (appear / 0.7) * 0.22 : 0.96 + ((appear - 0.7) / 0.3) * 0.04;
    const size = this.canvas.width;
    this.ctx.save();
    this.ctx.fillStyle = `rgba(12, 13, 14, ${ease * 0.54})`;
    this.ctx.fillRect(0, 0, size, size);
    this.ctx.translate(size / 2, size * 0.44);
    this.ctx.scale(slam, slam);
    this.ctx.globalAlpha = ease;
    const titleSize = Math.round(size * 0.082);
    this.ctx.font = `900 ${titleSize}px Georgia, "Times New Roman", serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    const title = 'ИГРА ОКОНЧЕНА';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = Math.max(2, titleSize * 0.1);
    this.ctx.strokeStyle = '#1d2021';
    this.ctx.strokeText(title, 0, 0);
    const grad = this.ctx.createLinearGradient(0, -titleSize * 0.55, 0, titleSize * 0.55);
    grad.addColorStop(0, '#fbf1c7');
    grad.addColorStop(0.45, '#fb4934');
    grad.addColorStop(1, '#9d0006');
    this.ctx.fillStyle = grad;
    this.ctx.fillText(title, 0, 0);
    const subAppear = Math.min(1, Math.max(0, (deathProgress - 0.08) / 0.18));
    if (subAppear > 0) {
      const subSize = Math.round(titleSize * 0.44);
      this.ctx.globalAlpha = ease * subAppear;
      this.ctx.font = `700 ${subSize}px Georgia, "Times New Roman", serif`;
      const reasonText = reason === 'TIME' ? 'ВРЕМЯ ВЫШЛО' : 'КЛУБОК НЕ РАСПУТАН';
      const subtitle = `${reasonText} • УР. ${level} • СЧЁТ: ${score}`;
      this.ctx.strokeText(subtitle, 0, titleSize * 0.92);
      this.ctx.fillStyle = '#d5c4a1';
      this.ctx.fillText(subtitle, 0, titleSize * 0.92);
    }
    this.ctx.restore();
  }
}
