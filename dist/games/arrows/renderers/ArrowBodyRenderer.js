import { ColorUtils } from '../../../core/utils/ColorUtils.js';
export class ArrowBodyRenderer {
    render(ctx, arrow, segments, cellSize, phase, deathProgress) {
        if (segments.length === 0 || segments[0].length < 2) {
            return;
        }
        const half = cellSize / 2;
        const isBonus = arrow.mechanic === 'BONUS';
        const isIce = arrow.mechanic === 'ICE';
        const bonusPulse = isBonus ? 1 + Math.sin(phase * 5.2 + arrow.id) * 0.14 : 1;
        const lineWidth = Math.max(1.8, cellSize * (isBonus ? 0.17 : 0.14));
        const strokeColor = arrow.state === 'BLOCKED'
            ? '#fb4934'
            : ColorUtils.blendToAsh(arrow.palette.main, deathProgress, 0.34);
        const highlightColor = ColorUtils.blendToAsh(arrow.palette.light, deathProgress, 0.34);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let s = 0; s < segments.length; s++) {
            const seg = segments[s];
            if (seg.length < 2) {
                continue;
            }
            const pixelPoints = seg.map(p => ({
                x: p.x * cellSize + half,
                y: p.y * cellSize + half
            }));
            const drawPoints = s === 0 ? this.trimHeadEndForTip(pixelPoints, cellSize * 0.22) : pixelPoints;
            const path = this.buildRoundedPath(drawPoints, cellSize * 0.22);
            ctx.save();
            ctx.translate(0, cellSize * 0.045);
            ctx.strokeStyle = 'rgba(8, 9, 10, 0.65)';
            ctx.lineWidth = lineWidth * 1.15;
            ctx.stroke(path);
            ctx.restore();
            if (deathProgress <= 0) {
                ctx.save();
                ctx.globalAlpha = isBonus ? 0.34 : isIce ? 0.32 : 0.22;
                ctx.strokeStyle = isIce ? '#8ec07c' : strokeColor;
                ctx.lineWidth = lineWidth * (isBonus ? 2.4 * bonusPulse : isIce ? 2.1 : 1.9);
                ctx.stroke(path);
                ctx.restore();
            }
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            ctx.stroke(path);
            ctx.save();
            ctx.globalAlpha = isBonus ? 0.68 : isIce ? 0.65 : 0.42;
            ctx.strokeStyle = highlightColor;
            ctx.lineWidth = Math.max(0.8, lineWidth * (isBonus || isIce ? 0.42 : 0.32));
            ctx.stroke(path);
            ctx.restore();
            if (s === 0) {
                this.drawCleanHead(ctx, pixelPoints[0], arrow.headDir, cellSize, strokeColor, highlightColor, phase, arrow.id, deathProgress);
            }
        }
        const tailSeg = segments[segments.length - 1];
        const tailPixels = tailSeg.map(p => ({
            x: p.x * cellSize + half,
            y: p.y * cellSize + half
        }));
        this.drawMechanicMarker(ctx, tailPixels, arrow, cellSize, phase);
        if (arrow.state === 'BLOCKED' && arrow.blockedHitPoint) {
            this.drawCollisionSpark(ctx, arrow.blockedHitPoint, cellSize, arrow.blockedProgress);
        }
        ctx.restore();
    }
    trimHeadEndForTip(pts, trimDist) {
        const result = pts.map(p => ({ ...p }));
        if (result.length >= 2) {
            const p0 = result[0];
            const p1 = result[1];
            const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (d > trimDist * 1.1) {
                const t = trimDist / d;
                result[0] = { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t };
            }
        }
        return result;
    }
    buildRoundedPath(pts, cornerRadius) {
        const path = new Path2D();
        if (pts.length < 2) {
            return path;
        }
        path.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
            const prev = pts[i - 1];
            const curr = pts[i];
            const next = pts[i + 1];
            const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
            const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
            const r = Math.min(cornerRadius, d1 * 0.45, d2 * 0.45);
            if (r > 0.5) {
                path.arcTo(curr.x, curr.y, next.x, next.y, r);
            }
            else {
                path.lineTo(curr.x, curr.y);
            }
        }
        const last = pts[pts.length - 1];
        path.lineTo(last.x, last.y);
        return path;
    }
    drawCleanHead(ctx, tip, dir, cellSize, color, highlightColor, phase, id, deathProgress) {
        const angleMap = {
            RIGHT: 0,
            DOWN: Math.PI / 2,
            LEFT: Math.PI,
            UP: -Math.PI / 2
        };
        const pulse = 1 + Math.sin(phase * 2.6 + id * 0.8) * 0.03;
        const len = cellSize * 0.34 * pulse;
        const halfWidth = cellSize * 0.2 * pulse;
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(angleMap[dir]);
        if (deathProgress <= 0) {
            ctx.save();
            ctx.globalAlpha = 0.22;
            ctx.scale(1.24, 1.24);
            ctx.beginPath();
            ctx.moveTo(len * 0.72, 0);
            ctx.lineTo(-len * 0.5, halfWidth);
            ctx.lineTo(-len * 0.26, 0);
            ctx.lineTo(-len * 0.5, -halfWidth);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        }
        ctx.beginPath();
        ctx.moveTo(len * 0.72, 0);
        ctx.lineTo(-len * 0.5, halfWidth);
        ctx.lineTo(-len * 0.26, 0);
        ctx.lineTo(-len * 0.5, -halfWidth);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(len * 0.45, 0);
        ctx.lineTo(-len * 0.2, halfWidth * 0.42);
        ctx.lineTo(-len * 0.12, 0);
        ctx.closePath();
        ctx.fillStyle = highlightColor;
        ctx.fill();
        ctx.restore();
    }
    drawMechanicMarker(ctx, pts, arrow, cellSize, phase = 0) {
        if (arrow.mechanic === 'NORMAL') {
            return;
        }
        const midIdx = Math.floor((pts.length - 1) / 2);
        const a = pts[midIdx];
        const b = pts[Math.min(pts.length - 1, midIdx + 1)];
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        const r = Math.max(7, cellSize * 0.36);
        ctx.save();
        if (arrow.mechanic === 'ICE') {
            ctx.fillStyle = '#1d2021';
            ctx.strokeStyle = '#83a598';
            ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(1.5, cellSize * 0.065);
            for (let i = 0; i < 3; i++) {
                const ang = (Math.PI / 3) * i + phase * 0.4;
                const dx = Math.cos(ang) * r * 0.62;
                const dy = Math.sin(ang) * r * 0.62;
                ctx.beginPath();
                ctx.moveTo(cx - dx, cy - dy);
                ctx.lineTo(cx + dx, cy + dy);
                ctx.stroke();
            }
            ctx.restore();
            return;
        }
        if (arrow.mechanic === 'BONUS') {
            const spin = phase * 1.8;
            const pulse = 1 + Math.sin(phase * 5) * 0.14;
            const starR = r * 1.18 * pulse;
            ctx.translate(cx, cy);
            ctx.rotate(spin);
            ctx.fillStyle = '#1d2021';
            ctx.beginPath();
            ctx.arc(0, 0, starR * 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fbf1c7';
            ctx.strokeStyle = '#fe8019';
            ctx.lineWidth = Math.max(1.3, cellSize * 0.05);
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const ang = (Math.PI / 4) * i;
                const rad = i % 2 === 0 ? starR : starR * 0.38;
                const px = Math.cos(ang) * rad;
                const py = Math.sin(ang) * rad;
                if (i === 0) {
                    ctx.moveTo(px, py);
                }
                else {
                    ctx.lineTo(px, py);
                }
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            return;
        }
        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = Math.max(3, cellSize * 0.14);
        ctx.fillStyle = '#1d2021';
        ctx.strokeStyle = arrow.palette.main;
        ctx.lineWidth = Math.max(1.6, cellSize * 0.065);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (arrow.mechanic === 'LOCKED') {
            ctx.strokeStyle = arrow.palette.light;
            ctx.lineWidth = Math.max(1.7, cellSize * 0.068);
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.14, r * 0.38, Math.PI, 0);
            ctx.stroke();
            ctx.fillStyle = arrow.palette.main;
            ctx.fillRect(cx - r * 0.48, cy - r * 0.1, r * 0.96, r * 0.68);
            ctx.fillStyle = '#1d2021';
            ctx.beginPath();
            ctx.arc(cx, cy + r * 0.22, r * 0.14, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (arrow.mechanic === 'KEY') {
            ctx.strokeStyle = arrow.palette.light;
            ctx.lineWidth = Math.max(1.8, cellSize * 0.072);
            ctx.beginPath();
            ctx.arc(cx - r * 0.26, cy, r * 0.32, 0, Math.PI * 2);
            ctx.moveTo(cx + r * 0.06, cy);
            ctx.lineTo(cx + r * 0.62, cy);
            ctx.lineTo(cx + r * 0.62, cy + r * 0.34);
            ctx.moveTo(cx + r * 0.36, cy);
            ctx.lineTo(cx + r * 0.36, cy + r * 0.26);
            ctx.stroke();
        }
        ctx.restore();
    }
    drawCollisionSpark(ctx, hitPoint, cellSize, progress) {
        const cx = (hitPoint.x + 0.5) * cellSize;
        const cy = (hitPoint.y + 0.5) * cellSize;
        const alpha = Math.max(0, 1 - progress);
        const radius = cellSize * (0.2 + progress * 0.55);
        ctx.save();
        ctx.strokeStyle = `rgba(251, 73, 52, ${alpha})`;
        ctx.lineWidth = Math.max(1.5, cellSize * 0.07 * (1 - progress));
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}
//# sourceMappingURL=ArrowBodyRenderer.js.map