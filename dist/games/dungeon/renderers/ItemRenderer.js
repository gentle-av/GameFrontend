export class ItemRenderer {
    render(ctx, item, gridSize, phase) {
        const half = gridSize / 2;
        const bob = Math.sin(phase * 3.2 + item.id) * gridSize * 0.05;
        const cx = item.x * gridSize + half;
        const cy = item.y * gridSize + half + bob;
        const radius = gridSize * 0.3;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 10, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, item.y * gridSize + half + gridSize * 0.25, radius * 0.85, radius * 0.85 * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        if (item.kind === 'POTION') {
            const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.2, 1, cx, cy, radius);
            grad.addColorStop(0, '#fe8019');
            grad.addColorStop(0.55, '#fb4934');
            grad.addColorStop(1, '#9d0006');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy + radius * 0.1, radius * 0.86, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#d5c4a1';
            ctx.fillRect(cx - radius * 0.25, cy - radius * 0.95, radius * 0.5, radius * 0.35);
            ctx.fillStyle = 'rgba(251, 241, 199, 0.75)';
            ctx.beginPath();
            ctx.arc(cx - radius * 0.28, cy - radius * 0.12, radius * 0.18, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (item.kind === 'KEY') {
            ctx.strokeStyle = '#fabd2f';
            ctx.fillStyle = '#fe8019';
            ctx.lineWidth = Math.max(2, gridSize * 0.1);
            ctx.beginPath();
            ctx.arc(cx - radius * 0.35, cy, radius * 0.42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + radius * 0.05, cy);
            ctx.lineTo(cx + radius * 0.85, cy);
            ctx.lineTo(cx + radius * 0.85, cy + radius * 0.38);
            ctx.moveTo(cx + radius * 0.55, cy);
            ctx.lineTo(cx + radius * 0.55, cy + radius * 0.32);
            ctx.stroke();
        }
        else if (item.kind === 'SWORD') {
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(2, gridSize * 0.1);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.65, cy + radius * 0.65);
            ctx.lineTo(cx + radius * 0.72, cy - radius * 0.72);
            ctx.stroke();
            ctx.strokeStyle = '#fe8019';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.55, cy + radius * 0.05);
            ctx.lineTo(cx - radius * 0.05, cy + radius * 0.55);
            ctx.stroke();
        }
        else {
            ctx.fillStyle = '#83a598';
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(1.4, gridSize * 0.07);
            ctx.beginPath();
            ctx.moveTo(cx, cy - radius * 0.85);
            ctx.lineTo(cx + radius * 0.75, cy - radius * 0.45);
            ctx.lineTo(cx + radius * 0.55, cy + radius * 0.55);
            ctx.lineTo(cx, cy + radius * 0.9);
            ctx.lineTo(cx - radius * 0.55, cy + radius * 0.55);
            ctx.lineTo(cx - radius * 0.75, cy - radius * 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }
}
//# sourceMappingURL=ItemRenderer.js.map