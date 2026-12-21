import { ColorUtils } from '../../../core/utils/ColorUtils.js';
export class ArrowsBoardRenderer {
    constructor() {
        this.baseBg = { r: 29, g: 32, b: 33 };
        this.levelTints = ['#fe8019', '#b8bb26', '#83a598', '#d3869b', '#8ec07c', '#fabd2f'];
        this.cacheCanvas = null;
        this.cachedSize = 0;
        this.cachedGridSize = 0;
        this.cachedLevel = -1;
    }
    render(ctx, size, gridSize, cellSize, level) {
        if (!this.cacheCanvas ||
            this.cachedSize !== size ||
            this.cachedGridSize !== gridSize ||
            this.cachedLevel !== level) {
            this.rebuildCache(size, gridSize, cellSize, level);
        }
        if (this.cacheCanvas) {
            ctx.drawImage(this.cacheCanvas, 0, 0);
        }
    }
    rebuildCache(size, gridSize, cellSize, level) {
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
        const tint = ColorUtils.hexToRgb(tintHex);
        offCtx.fillStyle = ColorUtils.mixRgb(this.baseBg, tint, 0.03);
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
        const vignette = offCtx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.74);
        vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
        vignette.addColorStop(1, 'rgba(12, 13, 14, 0.45)');
        offCtx.fillStyle = vignette;
        offCtx.fillRect(0, 0, size, size);
        const inset = cellSize * 0.08;
        offCtx.strokeStyle = ColorUtils.rgba(tint, 0.24);
        offCtx.lineWidth = Math.max(1.5, cellSize * 0.05);
        offCtx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
    }
}
//# sourceMappingURL=ArrowsBoardRenderer.js.map