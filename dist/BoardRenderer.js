export class BoardRenderer {
    render(ctx, size, tileCount, gridSize) {
        for (let row = 0; row < tileCount; row++) {
            for (let col = 0; col < tileCount; col++) {
                ctx.fillStyle = (row + col) % 2 === 0 ? '#1d2021' : '#232627';
                ctx.fillRect(col * gridSize, row * gridSize, Math.ceil(gridSize), Math.ceil(gridSize));
            }
        }
        ctx.strokeStyle = 'rgba(235, 219, 178, 0.035)';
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
        const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size * 0.72);
        vignette.addColorStop(0, 'rgba(29, 32, 33, 0)');
        vignette.addColorStop(1, 'rgba(15, 17, 18, 0.45)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, size, size);
        const borderInset = gridSize * 0.12;
        ctx.strokeStyle = 'rgba(254, 128, 25, 0.16)';
        ctx.lineWidth = Math.max(1.5, gridSize * 0.07);
        ctx.strokeRect(borderInset, borderInset, size - borderInset * 2, size - borderInset * 2);
    }
}
//# sourceMappingURL=BoardRenderer.js.map