export class ArrowEntityRenderer {
    render(ctx, arrow, points, cellSize, phase, deathProgress) {
        if (points.length < 2) {
            return;
        }
        const half = cellSize / 2;
        const pixelPoints = points.map(p => ({
            x: p.x * cellSize + half,
            y: p.y * cellSize + half
        }));
        const pulse = 1 + Math.sin(phase * 2.6 + arrow.id * 0.9) * 0.03;
        const lineWidth = cellSize * 0.34 * pulse;
        const isFrozen = arrow.mechanic === 'FROZEN' && arrow.frozenHits > 0;
        const mainColor = isFrozen
            ? '#83a598'
            : this.blendToAsh(arrow.palette.main, deathProgress);
        const lightColor = isFrozen
            ? '#fbf1c7'
            : this.blendToAsh(arrow.palette.light, deathProgress);
        ctx.save();
        this.drawDropShadow(ctx, pixelPoints, lineWidth, cellSize, deathProgress);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = lineWidth + cellSize * 0.1;
        this.strokePolyline(ctx, pixelPoints);
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = lineWidth;
        this.strokePolyline(ctx, pixelPoints);
        ctx.strokeStyle = lightColor;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = lineWidth * 0.34;
        this.strokePolyline(ctx, pixelPoints);
        ctx.globalAlpha = 1;
        this.drawHeadTip(ctx, pixelPoints[0], arrow.headDir, cellSize, mainColor, lightColor);
        if (arrow.mechanic === 'DOUBLE') {
            const tailIdx = pixelPoints.length - 1;
            this.drawHeadTip(ctx, pixelPoints[tailIdx], arrow.tailDir, cellSize, mainColor, lightColor);
        }
        this.drawMechanicBadge(ctx, pixelPoints, arrow, cellSize);
        if (arrow.state === 'BLOCKED' && arrow.blockedHitPoint) {
            this.drawCollisionSpark(ctx, arrow.blockedHitPoint, cellSize, arrow.blockedProgress);
        }
        ctx.restore();
    }
    drawDropShadow(ctx, pts, lineWidth, cellSize, deathProgress) {
        const flatten = 1 - deathProgress * 0.55;
        const offset = cellSize * 0.16 * flatten;
        ctx.save();
        ctx.translate(offset, offset * 1.2);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = cellSize * 0.45 * flatten;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(8, 10, 10, 0.62)';
        ctx.lineWidth = lineWidth;
        this.strokePolyline(ctx, pts);
        ctx.restore();
    }
    strokePolyline(ctx, pts) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
    }
    drawHeadTip(ctx, tip, dir, cellSize, mainColor, lightColor) {
        const angleMap = {
            RIGHT: 0,
            DOWN: Math.PI / 2,
            LEFT: Math.PI,
            UP: -Math.PI / 2
        };
        const r = cellSize * 0.34;
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(angleMap[dir]);
        ctx.beginPath();
        ctx.moveTo(r * 1.15, 0);
        ctx.lineTo(-r * 0.68, r * 0.88);
        ctx.lineTo(-r * 0.32, 0);
        ctx.lineTo(-r * 0.68, -r * 0.88);
        ctx.closePath();
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(1.6, cellSize * 0.08);
        ctx.strokeStyle = '#1d2021';
        ctx.stroke();
        ctx.fillStyle = mainColor;
        ctx.fill();
        ctx.fillStyle = lightColor;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(r * 0.72, 0);
        ctx.lineTo(-r * 0.25, r * 0.36);
        ctx.lineTo(-r * 0.12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    drawMechanicBadge(ctx, pts, arrow, cellSize) {
        if (arrow.mechanic === 'NORMAL' || arrow.mechanic === 'DOUBLE') {
            return;
        }
        const anchor = pts[Math.floor(pts.length / 2)];
        const r = cellSize * 0.24;
        ctx.save();
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        if (arrow.mechanic === 'LOCKED') {
            ctx.strokeStyle = '#fabd2f';
            ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
            ctx.beginPath();
            ctx.arc(anchor.x, anchor.y - r * 0.22, r * 0.38, Math.PI, 0);
            ctx.stroke();
            ctx.fillStyle = '#fabd2f';
            ctx.fillRect(anchor.x - r * 0.48, anchor.y - r * 0.18, r * 0.96, r * 0.72);
        }
        else if (arrow.mechanic === 'KEY') {
            ctx.strokeStyle = '#fabd2f';
            ctx.lineWidth = Math.max(1.6, cellSize * 0.065);
            ctx.beginPath();
            ctx.arc(anchor.x - r * 0.28, anchor.y, r * 0.34, 0, Math.PI * 2);
            ctx.moveTo(anchor.x + r * 0.06, anchor.y);
            ctx.lineTo(anchor.x + r * 0.62, anchor.y);
            ctx.lineTo(anchor.x + r * 0.62, anchor.y + r * 0.32);
            ctx.stroke();
        }
        else if (arrow.mechanic === 'FROZEN' && arrow.frozenHits > 0) {
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
            for (let i = 0; i < 3; i++) {
                const ang = (Math.PI / 3) * i;
                ctx.beginPath();
                ctx.moveTo(anchor.x + Math.cos(ang) * r * 0.65, anchor.y + Math.sin(ang) * r * 0.65);
                ctx.lineTo(anchor.x - Math.cos(ang) * r * 0.65, anchor.y - Math.sin(ang) * r * 0.65);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
    drawCollisionSpark(ctx, hitPoint, cellSize, progress) {
        const cx = (hitPoint.x + 0.5) * cellSize;
        const cy = (hitPoint.y + 0.5) * cellSize;
        const alpha = Math.max(0, 1 - progress);
        const radius = cellSize * (0.25 + progress * 0.65);
        ctx.save();
        ctx.strokeStyle = `rgba(251, 73, 52, ${alpha})`;
        ctx.lineWidth = Math.max(2, cellSize * 0.09 * (1 - progress));
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    blendToAsh(hex, factor) {
        const t = Math.min(1, Math.max(0, factor));
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        if (t <= 0) {
            return `rgb(${r}, ${g}, ${b})`;
        }
        const luma = r * 0.299 + g * 0.587 + b * 0.114;
        const outR = Math.round(r + (luma * 0.5 + 50 - r) * t);
        const outG = Math.round(g + (luma * 0.48 + 46 - g) * t);
        const outB = Math.round(b + (luma * 0.45 + 42 - b) * t);
        return `rgb(${outR}, ${outG}, ${outB})`;
    }
}
//# sourceMappingURL=ArrowsEntityRenderer.js.map