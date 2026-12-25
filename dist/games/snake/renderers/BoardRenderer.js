import { ColorUtils } from '../../../core/utils/ColorUtils.js';
import { ObstacleRenderer } from './ObstacleRenderer.js';
export class BoardRenderer {
    constructor() {
        this.baseDark = { r: 29, g: 32, b: 33 };
        this.baseLight = { r: 35, g: 38, b: 39 };
        this.obstacleRenderer = new ObstacleRenderer();
    }
    render(ctx, size, tileCount, gridSize, palette, level, visualLength, obstacles, wrapWalls = false) {
        const tint = ColorUtils.hexToRgb(palette.body);
        const tintStrength = 0.06 + ((level - 1) % 3) * 0.025;
        const darkCell = ColorUtils.mixRgb(this.baseDark, tint, tintStrength * 0.65);
        const lightCell = ColorUtils.mixRgb(this.baseLight, tint, tintStrength * 1.15);
        for (let row = 0; row < tileCount; row++) {
            for (let col = 0; col < tileCount; col++) {
                ctx.fillStyle = (row + col) % 2 === 0 ? darkCell : lightCell;
                ctx.fillRect(col * gridSize, row * gridSize, Math.ceil(gridSize), Math.ceil(gridSize));
            }
        }
        this.drawCornerMarks(ctx, size, gridSize, tint, level);
        ctx.strokeStyle = ColorUtils.rgba(tint, 0.12);
        ctx.lineWidth = Math.max(1, gridSize * 0.04);
        for (let i = 1; i < tileCount; i++) {
            const pos = i * gridSize;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, size);
            ctx.moveTo(0, pos);
            ctx.lineTo(size, pos);
            ctx.stroke();
        }
        const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.26, size / 2, size / 2, size * 0.72);
        vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
        vignette.addColorStop(1, 'rgba(10, 12, 13, 0.65)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, size, size);
        this.obstacleRenderer.render(ctx, obstacles, gridSize, tint);
        const borderInset = gridSize * 0.12;
        const borderAlpha = visualLength >= 16 ? 0.42 : 0.24;
        ctx.save();
        if (wrapWalls) {
            ctx.strokeStyle = 'rgba(131, 165, 152, 0.85)';
            ctx.lineWidth = Math.max(2, gridSize * 0.11);
            ctx.setLineDash([gridSize * 0.45, gridSize * 0.3]);
            ctx.strokeRect(borderInset, borderInset, size - borderInset * 2, size - borderInset * 2);
            ctx.setLineDash([]);
        }
        else {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
            ctx.shadowBlur = gridSize * 0.45;
            ctx.strokeStyle = ColorUtils.rgba(tint, borderAlpha);
            ctx.lineWidth = Math.max(1.5, gridSize * 0.08);
            ctx.strokeRect(borderInset, borderInset, size - borderInset * 2, size - borderInset * 2);
        }
        ctx.restore();
    }
    drawCornerMarks(ctx, size, gridSize, tint, level) {
        const pattern = (level - 1) % 3;
        const arm = gridSize * 1.4;
        const inset = gridSize * 0.35;
        ctx.save();
        ctx.strokeStyle = ColorUtils.rgba(tint, 0.22);
        ctx.lineWidth = Math.max(1.5, gridSize * 0.07);
        if (pattern === 0) {
            const corners = [
                [inset, inset, 1, 1],
                [size - inset, inset, -1, 1],
                [inset, size - inset, 1, -1],
                [size - inset, size - inset, -1, -1]
            ];
            corners.forEach(([x, y, dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(x + dx * arm, y);
                ctx.lineTo(x, y);
                ctx.lineTo(x, y + dy * arm);
                ctx.stroke();
            });
        }
        else if (pattern === 1) {
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, gridSize * 3, 0, Math.PI * 2);
            ctx.stroke();
        }
        else {
            const mid = size / 2;
            const diamond = gridSize * 3.2;
            ctx.beginPath();
            ctx.moveTo(mid, mid - diamond);
            ctx.lineTo(mid + diamond, mid);
            ctx.lineTo(mid, mid + diamond);
            ctx.lineTo(mid - diamond, mid);
            ctx.closePath();
            ctx.stroke();
        }
        ctx.restore();
    }
}
//# sourceMappingURL=BoardRenderer.js.map