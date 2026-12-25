import { ColorUtils } from '../../../core/utils/ColorUtils.js';
export class SnakeBodyRenderer {
    constructor() {
        this.gruvboxSpectrum = [
            '#fb4934',
            '#fe8019',
            '#fabd2f',
            '#b8bb26',
            '#8ec07c',
            '#83a598',
            '#d3869b'
        ];
    }
    render(ctx, points, palette, gridSize, phase, visualLength, deathProgress = 0) {
        if (points.length === 0) {
            return;
        }
        const half = gridSize / 2;
        const total = points.length;
        ctx.save();
        if (total === 1) {
            const x = points[0].x * gridSize + half;
            const y = points[0].y * gridSize + half;
            const r = this.getSegmentRadius(0, visualLength, gridSize, phase, deathProgress);
            this.drawSingleShadow(ctx, x, y, r, gridSize, deathProgress);
            ctx.fillStyle = ColorUtils.blendToAsh(palette.body, deathProgress, 0.35);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }
        this.drawDropShadow(ctx, points, gridSize, phase, visualLength, deathProgress);
        ctx.fillStyle = '#1d2021';
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress) + gridSize * 0.05;
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress) + gridSize * 0.05;
            this.drawTaperedCapsule(ctx, current.x * gridSize + half, current.y * gridSize + half, r1, next.x * gridSize + half, next.y * gridSize + half, r2);
        }
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress);
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress);
            const rawColor = this.getSegmentColor(i, visualLength, palette, phase);
            const waveFade = this.getSegmentDeathFactor(i, total, deathProgress);
            ctx.fillStyle = ColorUtils.blendToAsh(rawColor, waveFade, 0.36);
            this.drawTaperedCapsule(ctx, current.x * gridSize + half, current.y * gridSize + half, r1, next.x * gridSize + half, next.y * gridSize + half, r2);
        }
        ctx.fillStyle = 'rgba(10, 12, 13, 0.34)';
        const bellyShift = gridSize * 0.06 * (1 - deathProgress * 0.5);
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress) * 0.88;
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress) * 0.88;
            this.drawTaperedCapsule(ctx, current.x * gridSize + half + bellyShift, current.y * gridSize + half + bellyShift, r1, next.x * gridSize + half + bellyShift, next.y * gridSize + half + bellyShift, r2);
        }
        const ridgeShift = -gridSize * 0.03 * (1 - deathProgress * 0.5);
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress) * 0.4;
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress) * 0.4;
            const ridgeBase = visualLength >= 16 ? '#fbf1c7' : palette.head;
            const waveFade = this.getSegmentDeathFactor(i, total, deathProgress);
            ctx.fillStyle = ColorUtils.blendToAsh(ridgeBase, waveFade, 0.52);
            this.drawTaperedCapsule(ctx, current.x * gridSize + half + ridgeShift, current.y * gridSize + half + ridgeShift, r1, next.x * gridSize + half + ridgeShift, next.y * gridSize + half + ridgeShift, r2);
        }
        if (visualLength >= 12) {
            this.drawDorsalMarkings(ctx, points, palette, gridSize, phase, visualLength, deathProgress);
        }
        ctx.restore();
    }
    getSegmentDeathFactor(index, total, deathProgress) {
        if (deathProgress <= 0) {
            return 0;
        }
        const normalizedPos = total > 1 ? index / (total - 1) : 0;
        const delayed = deathProgress * 1.35 - normalizedPos * 0.35;
        return Math.min(1, Math.max(0, delayed));
    }
    drawSingleShadow(ctx, x, y, r, gridSize, deathProgress) {
        const flatten = 1 - deathProgress * 0.55;
        const offset = gridSize * 0.2 * flatten;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = gridSize * 0.55 * flatten;
        ctx.shadowOffsetX = offset;
        ctx.shadowOffsetY = offset * 1.15;
        ctx.fillStyle = 'rgba(8, 10, 10, 0.65)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    drawDropShadow(ctx, points, gridSize, phase, visualLength, deathProgress) {
        const half = gridSize / 2;
        const total = points.length;
        const flatten = 1 - deathProgress * 0.55;
        const baseOffset = gridSize * 0.2 * flatten;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
        ctx.shadowBlur = gridSize * 0.62 * flatten;
        ctx.shadowOffsetX = baseOffset;
        ctx.shadowOffsetY = baseOffset * 1.2;
        ctx.fillStyle = 'rgba(8, 10, 10, 0.6)';
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress);
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress);
            const lift1 = (r1 / gridSize) * gridSize * 0.1 * flatten;
            const lift2 = (r2 / gridSize) * gridSize * 0.1 * flatten;
            this.drawTaperedCapsule(ctx, current.x * gridSize + half + lift1, current.y * gridSize + half + lift1, r1, next.x * gridSize + half + lift2, next.y * gridSize + half + lift2, r2);
        }
        ctx.restore();
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = gridSize * 0.24 * flatten;
        ctx.shadowOffsetX = baseOffset * 0.5;
        ctx.shadowOffsetY = baseOffset * 0.6;
        ctx.fillStyle = 'rgba(8, 10, 10, 0.55)';
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            if (Math.hypot(next.x - current.x, next.y - current.y) > 1.5) {
                continue;
            }
            const r1 = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress) * 0.95;
            const r2 = this.getSegmentRadius(i - 1, visualLength, gridSize, phase, deathProgress) * 0.95;
            this.drawTaperedCapsule(ctx, current.x * gridSize + half, current.y * gridSize + half, r1, next.x * gridSize + half, next.y * gridSize + half, r2);
        }
        ctx.restore();
    }
    getSegmentRadius(index, visualLength, gridSize, phase, deathProgress = 0) {
        const growthBonus = Math.min(0.12, Math.max(0, (visualLength - 3) * 0.007));
        const maxRadius = (gridSize * (1.04 + growthBonus)) / 2;
        const minRadius = maxRadius * 0.36;
        const wave = Math.sin(phase * 2.3 - index * 1.4);
        const normalized = (wave + 1) / 2;
        const span = Math.max(1, visualLength - 1);
        const tailFactor = Math.max(0.65, 1 - (index / span) * 0.28);
        const total = Math.ceil(visualLength);
        const fade = this.getSegmentDeathFactor(index, total, deathProgress);
        const easeShrink = 1 - Math.pow(1 - fade, 2);
        const shrinkFactor = 1 - easeShrink * 0.38;
        const baseRadius = minRadius + (maxRadius - minRadius) * normalized;
        return baseRadius * tailFactor * shrinkFactor;
    }
    getSegmentColor(index, visualLength, palette, phase) {
        if (visualLength >= 16) {
            const colorIndex = Math.floor(Math.abs(index * 0.7 - phase * 0.6)) % this.gruvboxSpectrum.length;
            return this.gruvboxSpectrum[colorIndex];
        }
        if (visualLength >= 12) {
            if (index % 3 === 0) {
                return palette.accent;
            }
            if (index % 3 === 1) {
                return palette.stripe;
            }
            return palette.body;
        }
        if (visualLength >= 7) {
            return index % 2 === 0 ? palette.body : palette.stripe;
        }
        return palette.body;
    }
    drawDorsalMarkings(ctx, points, palette, gridSize, phase, visualLength, deathProgress) {
        const half = gridSize / 2;
        const total = points.length;
        for (let i = 1; i < total - 1; i++) {
            const current = points[i];
            const prev = points[i - 1];
            const cx = current.x * gridSize + half;
            const cy = current.y * gridSize + half;
            const radius = this.getSegmentRadius(i, visualLength, gridSize, phase, deathProgress);
            const angle = Math.atan2(prev.y - current.y, prev.x - current.x);
            const waveFade = this.getSegmentDeathFactor(i, total, deathProgress);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            if (i % 2 === 1) {
                ctx.fillStyle = ColorUtils.blendToAsh('#282828', waveFade, 0.25);
                ctx.beginPath();
                ctx.moveTo(radius * 0.55, 0);
                ctx.lineTo(0, radius * 0.48);
                ctx.lineTo(-radius * 0.55, 0);
                ctx.lineTo(0, -radius * 0.48);
                ctx.closePath();
                ctx.fill();
            }
            if (visualLength >= 16 && i % 2 === 0) {
                ctx.fillStyle = ColorUtils.blendToAsh(palette.accent, waveFade, 0.45);
                [-1, 1].forEach(side => {
                    ctx.beginPath();
                    ctx.moveTo(radius * 0.15, side * radius * 0.85);
                    ctx.lineTo(-radius * 0.45, side * radius * 1.38);
                    ctx.lineTo(-radius * 0.35, side * radius * 0.72);
                    ctx.closePath();
                    ctx.fill();
                });
            }
            ctx.restore();
        }
    }
    drawTaperedCapsule(ctx, x1, y1, r1, x2, y2, r2) {
        ctx.beginPath();
        ctx.arc(x1, y1, r1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x2, y2, r2, 0, Math.PI * 2);
        ctx.fill();
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        if (dist <= Math.abs(r1 - r2) || dist < 0.001) {
            return;
        }
        const baseAngle = Math.atan2(dy, dx);
        const offset = Math.acos((r1 - r2) / dist);
        const a1 = baseAngle + offset;
        const a2 = baseAngle - offset;
        ctx.beginPath();
        ctx.moveTo(x1 + Math.cos(a1) * r1, y1 + Math.sin(a1) * r1);
        ctx.lineTo(x2 + Math.cos(a1) * r2, y2 + Math.sin(a1) * r2);
        ctx.lineTo(x2 + Math.cos(a2) * r2, y2 + Math.sin(a2) * r2);
        ctx.lineTo(x1 + Math.cos(a2) * r1, y1 + Math.sin(a2) * r1);
        ctx.closePath();
        ctx.fill();
    }
}
//# sourceMappingURL=SnakeBodyRenderer.js.map