export class GameRenderer {
    constructor(canvas, gridSize) {
        this.biteTimer = 0;
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('2D context unavailable');
        }
        this.ctx = context;
        this.gridSize = gridSize;
    }
    triggerBite() {
        this.biteTimer = 1;
    }
    render(snake, food, palette, progress = 1) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const foodPos = food.getPosition();
        this.drawFood(foodPos);
        const points = snake.getInterpolatedSegments(progress);
        const phase = snake.getStepCount() + progress;
        this.drawSnakeBody(points, palette, phase);
        if (points.length > 0) {
            const mouthOpen = this.calculateMouthOpenness(points[0], foodPos);
            this.drawSnakeHead(points[0], snake.getDirection(), palette, mouthOpen, phase);
        }
        if (this.biteTimer > 0) {
            this.biteTimer = Math.max(0, this.biteTimer - 0.08);
        }
    }
    calculateMouthOpenness(head, foodPos) {
        const distance = Math.hypot(head.x - foodPos.x, head.y - foodPos.y);
        const proximityOpen = distance < 2.8 ? Math.max(0, 1 - distance / 2.8) : 0;
        const chompPhase = this.biteTimer > 0 ? Math.sin(this.biteTimer * Math.PI) : 0;
        return Math.min(1, Math.max(proximityOpen, chompPhase));
    }
    drawFood(foodPos) {
        const half = this.gridSize / 2;
        const cx = foodPos.x * this.gridSize + half;
        const cy = foodPos.y * this.gridSize + half;
        const radius = half - 2;
        this.ctx.fillStyle = '#cc241d';
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = '#fb4934';
        this.ctx.beginPath();
        this.ctx.arc(cx - radius * 0.3, cy - radius * 0.3, radius * 0.25, 0, Math.PI * 2);
        this.ctx.fill();
    }
    getSegmentRadius(index, total, phase) {
        const maxRadius = (this.gridSize - 1) / 2;
        const minRadius = maxRadius * 0.45;
        const wave = Math.sin((phase - index) * Math.PI);
        const normalized = (wave + 1) / 2;
        const tailFactor = total > 1 ? 1 - (index / (total - 1)) * 0.25 : 1;
        const baseRadius = minRadius + (maxRadius - minRadius) * normalized;
        return baseRadius * tailFactor;
    }
    drawSnakeBody(points, palette, phase) {
        if (points.length === 0) {
            return;
        }
        const half = this.gridSize / 2;
        this.ctx.save();
        this.ctx.fillStyle = palette.body;
        if (points.length === 1) {
            const x = points[0].x * this.gridSize + half;
            const y = points[0].y * this.gridSize + half;
            const r = this.getSegmentRadius(0, 1, phase);
            this.ctx.beginPath();
            this.ctx.arc(x, y, r, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
            return;
        }
        for (let i = points.length - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            const r1 = this.getSegmentRadius(i, points.length, phase);
            const r2 = this.getSegmentRadius(i - 1, points.length, phase);
            const x1 = current.x * this.gridSize + half;
            const y1 = current.y * this.gridSize + half;
            const x2 = next.x * this.gridSize + half;
            const y2 = next.y * this.gridSize + half;
            this.drawTaperedCapsule(x1, y1, r1, x2, y2, r2);
        }
        this.ctx.restore();
    }
    drawTaperedCapsule(x1, y1, r1, x2, y2, r2) {
        this.ctx.beginPath();
        this.ctx.arc(x1, y1, r1, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.beginPath();
        this.ctx.arc(x2, y2, r2, 0, Math.PI * 2);
        this.ctx.fill();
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
        this.ctx.beginPath();
        this.ctx.moveTo(x1 + Math.cos(a1) * r1, y1 + Math.sin(a1) * r1);
        this.ctx.lineTo(x2 + Math.cos(a1) * r2, y2 + Math.sin(a1) * r2);
        this.ctx.lineTo(x2 + Math.cos(a2) * r2, y2 + Math.sin(a2) * r2);
        this.ctx.lineTo(x1 + Math.cos(a2) * r1, y1 + Math.sin(a2) * r1);
        this.ctx.closePath();
        this.ctx.fill();
    }
    drawSnakeHead(head, direction, palette, mouthOpen, phase) {
        const half = this.gridSize / 2;
        const cx = head.x * this.gridSize + half;
        const cy = head.y * this.gridSize + half;
        const radius = (this.gridSize + 1) / 2;
        const angleMap = {
            RIGHT: 0,
            DOWN: Math.PI / 2,
            LEFT: Math.PI,
            UP: -Math.PI / 2
        };
        const jawAngle = 0.06 + mouthOpen * 0.68;
        this.ctx.save();
        this.ctx.translate(cx, cy);
        this.ctx.rotate(angleMap[direction]);
        this.drawForkedTongue(radius, phase, mouthOpen);
        this.ctx.fillStyle = '#9d0006';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
        this.ctx.fill();
        this.drawFangs(radius, jawAngle, mouthOpen);
        this.drawFierceSkull(radius, jawAngle, palette);
        this.drawNostrils(radius, jawAngle);
        this.drawFierceEyes(radius, jawAngle);
        this.ctx.restore();
    }
    drawForkedTongue(radius, phase, mouthOpen) {
        const flick = Math.max(0, Math.sin(phase * 1.6));
        const reach = mouthOpen > 0.2 ? radius * 0.5 : flick * radius * 0.72;
        if (reach < 1.5) {
            return;
        }
        const base = radius * 0.65;
        const tip = base + reach;
        const fork = tip - 2.6;
        const wiggle = Math.sin(phase * 9) * 1.1;
        this.ctx.strokeStyle = '#fb4934';
        this.ctx.lineWidth = 1.4;
        this.ctx.lineCap = 'round';
        this.ctx.beginPath();
        this.ctx.moveTo(base, 0);
        this.ctx.lineTo(fork, wiggle * 0.4);
        this.ctx.moveTo(fork, wiggle * 0.4);
        this.ctx.lineTo(tip, -2.1 + wiggle);
        this.ctx.moveTo(fork, wiggle * 0.4);
        this.ctx.lineTo(tip, 2.1 + wiggle);
        this.ctx.stroke();
    }
    drawFierceSkull(radius, jawAngle, palette) {
        this.ctx.fillStyle = palette.head;
        this.ctx.beginPath();
        this.ctx.moveTo(-radius * 0.2, 0);
        this.ctx.lineTo(Math.cos(jawAngle) * radius * 1.05, Math.sin(jawAngle) * radius * 0.96);
        this.ctx.lineTo(radius * 0.35, radius * 1.06);
        this.ctx.lineTo(-radius * 0.65, radius * 1.02);
        this.ctx.arc(0, 0, radius * 0.95, Math.PI * 0.65, Math.PI * 1.35);
        this.ctx.lineTo(-radius * 0.65, -radius * 1.02);
        this.ctx.lineTo(radius * 0.35, -radius * 1.06);
        this.ctx.lineTo(Math.cos(-jawAngle) * radius * 1.05, Math.sin(-jawAngle) * radius * 0.96);
        this.ctx.closePath();
        this.ctx.fill();
    }
    drawFangs(radius, jawAngle, mouthOpen) {
        if (mouthOpen <= 0.05) {
            return;
        }
        this.ctx.fillStyle = '#fbf1c7';
        const outerBase = radius * 0.88;
        const outerTip = radius * 0.52;
        const innerBase = radius * 0.62;
        const innerTip = radius * 0.36;
        [-1, 1].forEach(side => {
            const edge = side * jawAngle;
            this.ctx.beginPath();
            this.ctx.moveTo(Math.cos(edge) * outerBase, Math.sin(edge) * outerBase);
            this.ctx.lineTo(Math.cos(edge - side * 0.17) * outerBase, Math.sin(edge - side * 0.17) * outerBase);
            this.ctx.lineTo(Math.cos(edge - side * 0.08) * outerTip, Math.sin(edge - side * 0.08) * outerTip);
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.beginPath();
            this.ctx.moveTo(Math.cos(edge - side * 0.2) * innerBase, Math.sin(edge - side * 0.2) * innerBase);
            this.ctx.lineTo(Math.cos(edge - side * 0.34) * innerBase, Math.sin(edge - side * 0.34) * innerBase);
            this.ctx.lineTo(Math.cos(edge - side * 0.27) * innerTip, Math.sin(edge - side * 0.27) * innerTip);
            this.ctx.closePath();
            this.ctx.fill();
        });
    }
    drawNostrils(radius, jawAngle) {
        const nostrilX = radius * 0.72;
        const nostrilY = Math.max(radius * 0.24, Math.sin(jawAngle) * radius * 0.55 + 1.4);
        this.ctx.fillStyle = '#1d2021';
        [-1, 1].forEach(side => {
            this.ctx.beginPath();
            this.ctx.ellipse(nostrilX, side * nostrilY, 1.3, 0.7, side * 0.3, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
    drawFierceEyes(radius, jawAngle) {
        const eyeX = radius * 0.12;
        const eyeY = Math.max(radius * 0.52, Math.sin(jawAngle) * radius * 0.65 + 2.4);
        [-1, 1].forEach(side => {
            const y = side * eyeY;
            this.ctx.fillStyle = '#fb4934';
            this.ctx.beginPath();
            this.ctx.moveTo(eyeX - 2.6, y + side * 0.5);
            this.ctx.lineTo(eyeX + 2.6, y - side * 1.4);
            this.ctx.lineTo(eyeX + 1.2, y + side * 2.4);
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.fillStyle = '#fabd2f';
            this.ctx.beginPath();
            this.ctx.ellipse(eyeX + 0.5, y + side * 0.3, 1.4, 0.65, -side * 0.25, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = '#1d2021';
            this.ctx.lineWidth = 2.1;
            this.ctx.lineCap = 'round';
            this.ctx.beginPath();
            this.ctx.moveTo(eyeX - 3.2, y + side * 2.8);
            this.ctx.lineTo(eyeX + 3.4, y - side * 1.9);
            this.ctx.stroke();
        });
    }
}
//# sourceMappingURL=GameRenderer.js.map