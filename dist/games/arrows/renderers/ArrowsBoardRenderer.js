export class ArrowsBoardRenderer {
    constructor() {
        this.baseDark = { r: 29, g: 32, b: 33 };
        this.baseLight = { r: 35, g: 38, b: 39 };
        this.levelTints = ['#fe8019', '#b8bb26', '#83a598', '#d3869b', '#8ec07c', '#fabd2f'];
    }
    render(ctx, size, gridSize, cellSize, level) {
        const tintHex = this.levelTints[(level - 1) % this.levelTints.length];
        const tint = this.hexToRgb(tintHex);
        const tintStrength = 0.05 + ((level - 1) % 3) * 0.02;
        const darkCell = this.mixColors(this.baseDark, tint, tintStrength * 0.65);
        const lightCell = this.mixColors(this.baseLight, tint, tintStrength * 1.15);
        for (let row = 0; row < gridSize; row++) {
            for (let col = 0; col < gridSize; col++) {
                ctx.fillStyle = (row + col) % 2 === 0 ? darkCell : lightCell;
                ctx.fillRect(col * cellSize, row * cellSize, Math.ceil(cellSize), Math.ceil(cellSize));
            }
        }
        ctx.strokeStyle = this.rgba(tint, 0.11);
        ctx.lineWidth = Math.max(1, cellSize * 0.035);
        for (let i = 1; i < gridSize; i++) {
            const pos = i * cellSize;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, size);
            ctx.moveTo(0, pos);
            ctx.lineTo(size, pos);
            ctx.stroke();
        }
        ctx.fillStyle = this.rgba(tint, 0.16);
        const dotRadius = Math.max(1.2, cellSize * 0.045);
        for (let row = 0; row < gridSize; row++) {
            for (let col = 0; col < gridSize; col++) {
                ctx.beginPath();
                ctx.arc((col + 0.5) * cellSize, (row + 0.5) * cellSize, dotRadius, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.72);
        vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
        vignette.addColorStop(1, 'rgba(10, 12, 13, 0.62)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, size, size);
        const inset = cellSize * 0.1;
        ctx.save();
        ctx.strokeStyle = this.rgba(tint, 0.28);
        ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
        ctx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
        ctx.restore();
    }
    hexToRgb(hex) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }
    mixColors(base, tint, ratio) {
        const r = Math.round(base.r + (tint.r - base.r) * ratio);
        const g = Math.round(base.g + (tint.g - base.g) * ratio);
        const b = Math.round(base.b + (tint.b - base.b) * ratio);
        return `rgb(${r}, ${g}, ${b})`;
    }
    rgba(color, alpha) {
        return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
    }
}
//# sourceMappingURL=ArrowsBoardRenderer.js.map