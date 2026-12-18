interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class ArrowsBoardRenderer {
  private baseBg: RgbColor = { r: 29, g: 32, b: 33 };
  private levelTints: string[] = ['#fe8019', '#b8bb26', '#83a598', '#d3869b', '#8ec07c', '#fabd2f'];
  private cacheCanvas: HTMLCanvasElement | null = null;
  private cachedSize: number = 0;
  private cachedGridSize: number = 0;
  private cachedLevel: number = -1;

  public render(
    ctx: CanvasRenderingContext2D,
    size: number,
    gridSize: number,
    cellSize: number,
    level: number
  ): void {
    if (
      !this.cacheCanvas ||
      this.cachedSize !== size ||
      this.cachedGridSize !== gridSize ||
      this.cachedLevel !== level
    ) {
      this.rebuildCache(size, gridSize, cellSize, level);
    }
    if (this.cacheCanvas) {
      ctx.drawImage(this.cacheCanvas, 0, 0);
    }
  }

  private rebuildCache(
    size: number,
    gridSize: number,
    cellSize: number,
    level: number
  ): void {
    if (!this.cacheCanvas) {
      this.cacheCanvas = document.createElement('canvas');
    }
    this.cacheCanvas.width = size;
    this.cacheCanvas.height = size;
    const offCtx = this.cacheCanvas.getContext('2d');
    if (!offCtx) {
      return;
    }
    this.cachedSize = size;
    this.cachedGridSize = gridSize;
    this.cachedLevel = level;
    const tintHex = this.levelTints[(level - 1) % this.levelTints.length];
    const tint = this.hexToRgb(tintHex);
    offCtx.fillStyle = this.mixColors(this.baseBg, tint, 0.03);
    offCtx.fillRect(0, 0, size, size);
    offCtx.fillStyle = 'rgba(168, 153, 132, 0.14)';
    const dotRadius = Math.max(1, cellSize * 0.032);
    offCtx.beginPath();
    for (let row = 0; row < gridSize; row++) {
      const cy = (row + 0.5) * cellSize;
      for (let col = 0; col < gridSize; col++) {
        const cx = (col + 0.5) * cellSize;
        offCtx.moveTo(cx + dotRadius, cy);
        offCtx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
      }
    }
    offCtx.fill();
    const vignette = offCtx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.34,
      size / 2,
      size / 2,
      size * 0.74
    );
    vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
    vignette.addColorStop(1, 'rgba(12, 13, 14, 0.45)');
    offCtx.fillStyle = vignette;
    offCtx.fillRect(0, 0, size, size);
    const inset = cellSize * 0.08;
    offCtx.strokeStyle = this.rgba(tint, 0.24);
    offCtx.lineWidth = Math.max(1.5, cellSize * 0.05);
    offCtx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
  }

  private hexToRgb(hex: string): RgbColor {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  private mixColors(base: RgbColor, tint: RgbColor, ratio: number): string {
    const r = Math.round(base.r + (tint.r - base.r) * ratio);
    const g = Math.round(base.g + (tint.g - base.g) * ratio);
    const b = Math.round(base.b + (tint.b - base.b) * ratio);
    return `rgb(${r}, ${g}, ${b})`;
  }

  private rgba(color: RgbColor, alpha: number): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
  }
}
