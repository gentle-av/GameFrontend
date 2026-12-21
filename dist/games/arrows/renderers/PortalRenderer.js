export class PortalRenderer {
    render(ctx, portals, cellSize, phase) {
        const half = cellSize / 2;
        ctx.save();
        for (const portal of portals) {
            const nodes = [portal.entry, portal.exit];
            const pulse = 1 + Math.sin(phase * 3.8 + portal.id) * 0.1;
            for (let i = 0; i < nodes.length; i++) {
                const cx = nodes[i].x * cellSize + half;
                const cy = nodes[i].y * cellSize + half;
                const r = cellSize * 0.38 * pulse;
                const spin = phase * 2.6 * (i === 0 ? 1 : -1);
                ctx.fillStyle = '#141617';
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 0.25;
                ctx.strokeStyle = portal.color;
                ctx.lineWidth = Math.max(2, cellSize * 0.14);
                ctx.beginPath();
                ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1;
                ctx.strokeStyle = portal.color;
                ctx.lineWidth = Math.max(1.6, cellSize * 0.075);
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.88, spin, spin + Math.PI * 1.45);
                ctx.stroke();
                ctx.fillStyle = portal.color;
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
}
//# sourceMappingURL=PortalRenderer.js.map