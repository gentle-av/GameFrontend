export class EntityRenderer {
    renderItem(ctx, item, gridSize, phase) {
        const half = gridSize / 2;
        const bob = Math.sin(phase * 3.2 + item.id) * gridSize * 0.05;
        const cx = item.x * gridSize + half;
        const cy = item.y * gridSize + half + bob;
        const radius = gridSize * 0.3;
        this.drawShadow(ctx, cx, item.y * gridSize + half + gridSize * 0.25, radius * 0.85, gridSize);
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
    renderEnemy(ctx, enemy, gridSize, moveProgress, phase) {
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
            this.drawShadow(ctx, cx, cy + radius * 0.65, radius * 0.92, gridSize);
        }
        ctx.save();
        if (enemy.kind === 'SLIME') {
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
        else if (enemy.kind === 'SKELETON') {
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
        else if (enemy.kind === 'MAGE') {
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
        else if (enemy.kind === 'GHOST') {
            const floatY = cy + Math.sin(phase * 3.6 + enemy.id) * gridSize * 0.08;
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
        else if (enemy.kind === 'BOSS') {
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
        else {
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
        ctx.restore();
    }
    renderProjectiles(ctx, projectiles, gridSize, now) {
        const half = gridSize / 2;
        ctx.save();
        projectiles.forEach(proj => {
            const t = Math.min(1, Math.max(0, (now - proj.startTime) / proj.durationMs));
            const x = (proj.fromX + (proj.toX - proj.fromX) * t) * gridSize + half;
            const y = (proj.fromY + (proj.toY - proj.fromY) * t) * gridSize + half;
            const glow = ctx.createRadialGradient(x, y, 1, x, y, gridSize * 0.34);
            glow.addColorStop(0, '#fbf1c7');
            glow.addColorStop(0.45, proj.color);
            glow.addColorStop(1, 'rgba(211, 134, 155, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, gridSize * 0.34, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }
    renderPlayer(ctx, player, visualPos, gridSize, phase, deathProgress, descentProgress = 0) {
        const descendT = Math.min(1, Math.max(0, descentProgress));
        const descendEase = descendT * descendT;
        const half = gridSize / 2;
        const cx = visualPos.x * gridSize + half;
        const cy = visualPos.y * gridSize + half + descendEase * gridSize * 0.24;
        const shrink = (1 - Math.min(1, deathProgress * 1.4) * 0.32) * (1 - descendEase * 0.68);
        const breathe = 1 + Math.sin(phase * 3.1) * 0.04 * (1 - descendT);
        const radius = gridSize * 0.39 * breathe * shrink;
        const shadowAlpha = Math.max(0.2, 1 - deathProgress * 0.7) * (1 - descendEase);
        if (shadowAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = shadowAlpha;
            this.drawShadow(ctx, cx, cy + radius * 0.68, radius * 0.95, gridSize);
            ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0.25, 1 - deathProgress * 0.7) * (1 - descendEase * 0.95);
        const bodyGrad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, 1, cx, cy, radius);
        bodyGrad.addColorStop(0, '#fbf1c7');
        bodyGrad.addColorStop(0.35, '#fabd2f');
        bodyGrad.addColorStop(0.85, '#fe8019');
        bodyGrad.addColorStop(1, '#d65d0e');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.07 * (1 - descendEase * 0.5));
        ctx.stroke();
        const eyeShift = player.facingX * radius * 0.22;
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.arc(cx - radius * 0.22 + eyeShift, cy - radius * 0.1, radius * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + radius * 0.26 + eyeShift, cy - radius * 0.1, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    renderFloatingTexts(ctx, texts, gridSize, now) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = Math.max(11, Math.round(gridSize * 0.46));
        ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
        texts.forEach(item => {
            const t = Math.min(1, Math.max(0, (now - item.startTime) / item.durationMs));
            const cx = (item.x + 0.5) * gridSize;
            const cy = (item.y + 0.35 - t * 0.85) * gridSize;
            ctx.globalAlpha = 1 - Math.pow(t, 2);
            ctx.lineWidth = Math.max(2, gridSize * 0.1);
            ctx.strokeStyle = '#1d2021';
            ctx.strokeText(item.text, cx, cy);
            ctx.fillStyle = item.color;
            ctx.fillText(item.text, cx, cy);
        });
        ctx.restore();
    }
    drawShadow(ctx, cx, cy, rx, gridSize) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 10, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, rx * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
//# sourceMappingURL=EntityRenderer.js.map