export class EnemyRenderer {
    render(ctx, enemy, gridSize, moveProgress, phase) {
        const t = Math.min(1, Math.max(0, moveProgress));
        const lungeDecay = Math.sin(t * Math.PI);
        const vx = enemy.prevX + (enemy.x - enemy.prevX) * t + enemy.lungeX * lungeDecay;
        const vy = enemy.prevY + (enemy.y - enemy.prevY) * t + enemy.lungeY * lungeDecay;
        const half = gridSize / 2;
        const cx = vx * gridSize + half;
        const cy = vy * gridSize + half;
        const pulse = 1 + Math.sin(phase * 4 + enemy.id) * 0.06;
        const baseScale = enemy.kind === 'BOSS' ? 0.45 : 0.37;
        const radius = gridSize * baseScale * pulse;
        if (enemy.kind !== 'GHOST') {
            ctx.save();
            ctx.fillStyle = 'rgba(8, 10, 10, 0.58)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + radius * 0.65, radius * 0.92, radius * 0.92 * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.save();
        if (enemy.kind === 'SLIME') {
            this.drawSlime(ctx, cx, cy, radius);
        }
        else if (enemy.kind === 'SKELETON') {
            this.drawSkeleton(ctx, cx, cy, radius);
        }
        else if (enemy.kind === 'MAGE') {
            this.drawMage(ctx, cx, cy, radius);
        }
        else if (enemy.kind === 'GHOST') {
            this.drawGhost(ctx, cx, cy, radius, gridSize, phase, enemy.id);
        }
        else if (enemy.kind === 'BOSS') {
            this.drawBoss(ctx, cx, cy, radius, gridSize);
        }
        else {
            this.drawDemon(ctx, cx, cy, radius);
        }
        if (enemy.hp < enemy.maxHp) {
            const barW = gridSize * (enemy.kind === 'BOSS' ? 0.9 : 0.74);
            const barH = Math.max(2.5, gridSize * 0.1);
            const bx = cx - barW / 2;
            const by = cy - radius - barH * 1.8;
            ctx.fillStyle = '#1d2021';
            ctx.fillRect(bx, by, barW, barH);
            ctx.fillStyle = enemy.kind === 'BOSS' ? '#fabd2f' : '#fb4934';
            ctx.fillRect(bx, by, barW * Math.max(0, enemy.hp / enemy.maxHp), barH);
        }
        if (enemy.carriedKeys && enemy.carriedKeys.length > 0) {
            const hasLadderKey = enemy.carriedKeys.includes('KEY');
            const kx = cx + radius * 0.68;
            const ky = cy - radius * 0.68;
            const kr = Math.max(3, gridSize * 0.11);
            ctx.fillStyle = '#1d2021';
            ctx.beginPath();
            ctx.arc(kx, ky, kr * 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = hasLadderKey ? '#fabd2f' : '#8ec07c';
            ctx.beginPath();
            ctx.arc(kx, ky, kr, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
    drawSlime(ctx, cx, cy, radius) {
        const grad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, 1, cx, cy, radius);
        grad.addColorStop(0, '#b8bb26');
        grad.addColorStop(0.65, '#98971a');
        grad.addColorStop(1, '#504945');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy + radius * 0.1, radius * 0.95, Math.PI, 0);
        ctx.quadraticCurveTo(cx + radius * 1.05, cy + radius * 0.75, cx, cy + radius * 0.75);
        ctx.quadraticCurveTo(cx - radius * 1.05, cy + radius * 0.75, cx - radius * 0.95, cy + radius * 0.1);
        ctx.fill();
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.3, cy + radius * 0.15, radius * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.3, cy + radius * 0.15, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
    }
    drawSkeleton(ctx, cx, cy, radius) {
        ctx.fillStyle = '#ebdbb2';
        ctx.beginPath();
        ctx.arc(cx, cy - radius * 0.1, radius * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - radius * 0.42, cy + radius * 0.35, radius * 0.84, radius * 0.42);
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.28, cy - radius * 0.12, radius * 0.18, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.28, cy - radius * 0.12, radius * 0.18, 0, Math.PI * 2);
        ctx.fill();
    }
    drawMage(ctx, cx, cy, radius) {
        ctx.fillStyle = '#b16286';
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius * 1.05);
        ctx.lineTo(cx + radius * 0.85, cy + radius * 0.78);
        ctx.lineTo(cx - radius * 0.85, cy + radius * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d3869b';
        ctx.beginPath();
        ctx.arc(cx, cy - radius * 0.15, radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.16, cy - radius * 0.18, radius * 0.11, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.16, cy - radius * 0.18, radius * 0.11, 0, Math.PI * 2);
        ctx.fill();
    }
    drawGhost(ctx, cx, cy, radius, gridSize, phase, id) {
        const floatY = cy + Math.sin(phase * 3.6 + id) * gridSize * 0.08;
        ctx.globalAlpha = 0.78;
        const grad = ctx.createRadialGradient(cx, floatY - radius * 0.2, 1, cx, floatY, radius * 1.1);
        grad.addColorStop(0, '#fbf1c7');
        grad.addColorStop(0.55, '#83a598');
        grad.addColorStop(1, 'rgba(69, 133, 136, 0.15)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, floatY - radius * 0.1, radius * 0.86, Math.PI, 0);
        ctx.lineTo(cx + radius * 0.86, floatY + radius * 0.75);
        ctx.lineTo(cx + radius * 0.3, floatY + radius * 0.45);
        ctx.lineTo(cx, floatY + radius * 0.78);
        ctx.lineTo(cx - radius * 0.3, floatY + radius * 0.45);
        ctx.lineTo(cx - radius * 0.86, floatY + radius * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.26, floatY - radius * 0.12, radius * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.26, floatY - radius * 0.12, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
    }
    drawBoss(ctx, cx, cy, radius, gridSize) {
        const grad = ctx.createRadialGradient(cx - radius * 0.2, cy - radius * 0.2, 1, cx, cy, radius);
        grad.addColorStop(0, '#fabd2f');
        grad.addColorStop(0.45, '#fb4934');
        grad.addColorStop(1, '#79241f');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy + radius * 0.06, radius * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fabd2f';
        ctx.lineWidth = Math.max(1.5, gridSize * 0.08);
        ctx.stroke();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.58, cy - radius * 0.58);
        ctx.lineTo(cx - radius * 0.42, cy - radius * 1.08);
        ctx.lineTo(cx - radius * 0.15, cy - radius * 0.72);
        ctx.lineTo(cx, cy - radius * 1.15);
        ctx.lineTo(cx + radius * 0.15, cy - radius * 0.72);
        ctx.lineTo(cx + radius * 0.42, cy - radius * 1.08);
        ctx.lineTo(cx + radius * 0.58, cy - radius * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fbf1c7';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.3, cy, radius * 0.16, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.3, cy, radius * 0.16, 0, Math.PI * 2);
        ctx.fill();
    }
    drawDemon(ctx, cx, cy, radius) {
        const grad = ctx.createRadialGradient(cx - radius * 0.2, cy - radius * 0.2, 1, cx, cy, radius);
        grad.addColorStop(0, '#fe8019');
        grad.addColorStop(0.5, '#fb4934');
        grad.addColorStop(1, '#9d0006');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.55, cy - radius * 0.55);
        ctx.lineTo(cx - radius * 0.95, cy - radius * 1.15);
        ctx.lineTo(cx - radius * 0.2, cy - radius * 0.78);
        ctx.moveTo(cx + radius * 0.55, cy - radius * 0.55);
        ctx.lineTo(cx + radius * 0.95, cy - radius * 1.15);
        ctx.lineTo(cx + radius * 0.2, cy - radius * 0.78);
        ctx.fill();
        ctx.fillStyle = '#fbf1c7';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.3, cy - radius * 0.08, radius * 0.16, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.3, cy - radius * 0.08, radius * 0.16, 0, Math.PI * 2);
        ctx.fill();
    }
}
//# sourceMappingURL=EnemyRenderer.js.map