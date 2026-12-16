export class GameRenderer {
    constructor(canvas, gridSize) {
        this.logicalSize = 400;
        this.biteTimer = 0;
        this.gruvboxSpectrum = [
            '#fb4934',
            '#fe8019',
            '#fabd2f',
            '#b8bb26',
            '#8ec07c',
            '#83a598',
            '#d3869b'
        ];
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('2D context unavailable');
        }
        this.ctx = context;
        this.gridSize = gridSize;
        this.tileCount = Math.round(this.logicalSize / gridSize);
        this.setupResolution();
        window.addEventListener('resize', () => this.setupResolution());
    }
    setupResolution() {
        const rect = this.canvas.getBoundingClientRect();
        const displaySize = rect.width > 0 ? rect.width : this.logicalSize;
        const dpr = window.devicePixelRatio || 1;
        const pixelSize = Math.round(displaySize * dpr);
        if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
            this.canvas.width = pixelSize;
            this.canvas.height = pixelSize;
        }
        this.gridSize = pixelSize / this.tileCount;
    }
    triggerBite() {
        this.biteTimer = 1;
    }
    render(snake, food, palette, progress = 1, isGameOver = false) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const foodPos = food.getPosition();
        this.drawFood(foodPos);
        const points = snake.getInterpolatedSegments(progress);
        const phase = snake.getStepCount() + progress;
        this.drawSnakeBody(points, palette, phase);
        if (points.length > 0) {
            const mouthOpen = isGameOver ? 0.15 : this.calculateMouthOpenness(points[0], foodPos);
            this.drawSnakeHead(points[0], snake.getDirection(), palette, mouthOpen, phase, isGameOver, points.length);
        }
        if (this.biteTimer > 0 && !isGameOver) {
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
        const radius = half - this.gridSize * 0.1;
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
        const growthBonus = Math.min(0.12, Math.max(0, (total - 3) * 0.007));
        const maxRadius = (this.gridSize * (1.04 + growthBonus)) / 2;
        const minRadius = maxRadius * 0.36;
        const wave = Math.sin(phase * 2.3 - index * 1.4);
        const normalized = (wave + 1) / 2;
        const tailFactor = total > 1 ? 1 - (index / (total - 1)) * 0.28 : 1;
        const baseRadius = minRadius + (maxRadius - minRadius) * normalized;
        return baseRadius * tailFactor;
    }
    getSegmentColor(index, total, palette, phase) {
        if (total >= 16) {
            const colorIndex = Math.floor(Math.abs(index * 0.7 - phase * 0.6)) % this.gruvboxSpectrum.length;
            return this.gruvboxSpectrum[colorIndex];
        }
        if (total >= 12) {
            if (index % 3 === 0) {
                return palette.accent;
            }
            if (index % 3 === 1) {
                return palette.stripe;
            }
            return palette.body;
        }
        if (total >= 7) {
            return index % 2 === 0 ? palette.body : palette.stripe;
        }
        return palette.body;
    }
    drawSnakeBody(points, palette, phase) {
        if (points.length === 0) {
            return;
        }
        const half = this.gridSize / 2;
        const total = points.length;
        this.ctx.save();
        if (total === 1) {
            const x = points[0].x * this.gridSize + half;
            const y = points[0].y * this.gridSize + half;
            const r = this.getSegmentRadius(0, 1, phase);
            this.ctx.fillStyle = palette.body;
            this.ctx.beginPath();
            this.ctx.arc(x, y, r, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
            return;
        }
        this.ctx.fillStyle = '#1d2021';
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            const r1 = this.getSegmentRadius(i, total, phase) + this.gridSize * 0.06;
            const r2 = this.getSegmentRadius(i - 1, total, phase) + this.gridSize * 0.06;
            this.drawTaperedCapsule(current.x * this.gridSize + half, current.y * this.gridSize + half, r1, next.x * this.gridSize + half, next.y * this.gridSize + half, r2);
        }
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            const r1 = this.getSegmentRadius(i, total, phase);
            const r2 = this.getSegmentRadius(i - 1, total, phase);
            this.ctx.fillStyle = this.getSegmentColor(i, total, palette, phase);
            this.drawTaperedCapsule(current.x * this.gridSize + half, current.y * this.gridSize + half, r1, next.x * this.gridSize + half, next.y * this.gridSize + half, r2);
        }
        for (let i = total - 1; i >= 1; i--) {
            const current = points[i];
            const next = points[i - 1];
            const r1 = this.getSegmentRadius(i, total, phase) * 0.42;
            const r2 = this.getSegmentRadius(i - 1, total, phase) * 0.42;
            this.ctx.fillStyle = total >= 16 ? '#fbf1c7' : palette.head;
            this.drawTaperedCapsule(current.x * this.gridSize + half, current.y * this.gridSize + half, r1, next.x * this.gridSize + half, next.y * this.gridSize + half, r2);
        }
        if (total >= 12) {
            this.drawDorsalMarkings(points, palette, phase);
        }
        this.ctx.restore();
    }
    drawDorsalMarkings(points, palette, phase) {
        const half = this.gridSize / 2;
        const total = points.length;
        for (let i = 1; i < total - 1; i++) {
            const current = points[i];
            const prev = points[i - 1];
            const cx = current.x * this.gridSize + half;
            const cy = current.y * this.gridSize + half;
            const radius = this.getSegmentRadius(i, total, phase);
            const angle = Math.atan2(prev.y - current.y, prev.x - current.x);
            this.ctx.save();
            this.ctx.translate(cx, cy);
            this.ctx.rotate(angle);
            if (i % 2 === 1) {
                this.ctx.fillStyle = '#282828';
                this.ctx.beginPath();
                this.ctx.moveTo(radius * 0.55, 0);
                this.ctx.lineTo(0, radius * 0.48);
                this.ctx.lineTo(-radius * 0.55, 0);
                this.ctx.lineTo(0, -radius * 0.48);
                this.ctx.closePath();
                this.ctx.fill();
            }
            if (total >= 16 && i % 2 === 0) {
                this.ctx.fillStyle = palette.accent;
                [-1, 1].forEach(side => {
                    this.ctx.beginPath();
                    this.ctx.moveTo(radius * 0.15, side * radius * 0.85);
                    this.ctx.lineTo(-radius * 0.45, side * radius * 1.38);
                    this.ctx.lineTo(-radius * 0.35, side * radius * 0.72);
                    this.ctx.closePath();
                    this.ctx.fill();
                });
            }
            this.ctx.restore();
        }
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
    drawSnakeHead(head, direction, palette, mouthOpen, phase, isGameOver, length) {
        const half = this.gridSize / 2;
        const cx = head.x * this.gridSize + half;
        const cy = head.y * this.gridSize + half;
        const growthScale = 1.05 + Math.min(0.14, Math.max(0, (length - 3) * 0.008));
        const radius = (this.gridSize * growthScale) / 2;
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
        if (!isGameOver) {
            this.drawForkedTongue(radius, phase, mouthOpen);
        }
        if (length >= 16) {
            this.drawHeadHorns(radius, palette);
        }
        this.ctx.fillStyle = '#9d0006';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
        this.ctx.fill();
        this.drawFangs(radius, jawAngle, mouthOpen);
        this.drawFierceSkull(radius, jawAngle, palette);
        this.drawNostrils(radius, jawAngle);
        if (isGameOver) {
            this.drawCrashedEyes(radius, jawAngle);
        }
        else {
            this.drawFierceEyes(radius, jawAngle);
        }
        this.ctx.restore();
    }
    drawHeadHorns(radius, palette) {
        this.ctx.fillStyle = palette.accent;
        [-1, 1].forEach(side => {
            this.ctx.beginPath();
            this.ctx.moveTo(-radius * 0.25, side * radius * 0.68);
            this.ctx.quadraticCurveTo(-radius * 0.75, side * radius * 1.25, -radius * 1.25, side * radius * 1.05);
            this.ctx.quadraticCurveTo(-radius * 0.75, side * radius * 0.85, -radius * 0.55, side * radius * 0.55);
            this.ctx.closePath();
            this.ctx.fill();
        });
    }
    drawForkedTongue(radius, phase, mouthOpen) {
        const scale = this.gridSize / 20;
        const flick = Math.max(0, Math.sin(phase * 1.6));
        const reach = mouthOpen > 0.2 ? radius * 0.5 : flick * radius * 0.72;
        if (reach < 1.5 * scale) {
            return;
        }
        const base = radius * 0.65;
        const tip = base + reach;
        const fork = tip - 2.6 * scale;
        const wiggle = Math.sin(phase * 9) * 1.1 * scale;
        this.ctx.strokeStyle = '#fb4934';
        this.ctx.lineWidth = 1.4 * scale;
        this.ctx.lineCap = 'round';
        this.ctx.beginPath();
        this.ctx.moveTo(base, 0);
        this.ctx.lineTo(fork, wiggle * 0.4);
        this.ctx.moveTo(fork, wiggle * 0.4);
        this.ctx.lineTo(tip, -2.1 * scale + wiggle);
        this.ctx.moveTo(fork, wiggle * 0.4);
        this.ctx.lineTo(tip, 2.1 * scale + wiggle);
        this.ctx.stroke();
    }
    drawFierceSkull(radius, jawAngle, palette) {
        this.ctx.fillStyle = palette.head;
        this.ctx.beginPath();
        this.ctx.moveTo(-radius * 0.2, 0);
        this.ctx.lineTo(Math.cos(jawAngle) * radius * 1.05, Math.sin(jawAngle) * radius * 0.96);
        this.ctx.lineTo(radius * 0.25, radius * 1.04);
        this.ctx.quadraticCurveTo(-radius * 0.45, radius * 0.95, -radius * 0.85, radius * 0.45);
        this.ctx.arc(0, 0, radius * 0.92, Math.PI * 0.82, Math.PI * 1.18);
        this.ctx.quadraticCurveTo(-radius * 0.45, -radius * 0.95, radius * 0.25, -radius * 1.04);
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
        const scale = this.gridSize / 20;
        const nostrilX = radius * 0.72;
        const nostrilY = Math.max(radius * 0.24, Math.sin(jawAngle) * radius * 0.55 + 1.4 * scale);
        this.ctx.fillStyle = '#1d2021';
        [-1, 1].forEach(side => {
            this.ctx.beginPath();
            this.ctx.ellipse(nostrilX, side * nostrilY, 1.3 * scale, 0.7 * scale, side * 0.3, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
    drawFierceEyes(radius, jawAngle) {
        const scale = this.gridSize / 20;
        const eyeX = radius * 0.12;
        const eyeY = Math.max(radius * 0.52, Math.sin(jawAngle) * radius * 0.65 + 2.4 * scale);
        [-1, 1].forEach(side => {
            const y = side * eyeY;
            this.ctx.fillStyle = '#fb4934';
            this.ctx.beginPath();
            this.ctx.moveTo(eyeX - 2.6 * scale, y + side * 0.5 * scale);
            this.ctx.lineTo(eyeX + 2.6 * scale, y - side * 1.4 * scale);
            this.ctx.lineTo(eyeX + 1.2 * scale, y + side * 2.4 * scale);
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.fillStyle = '#fabd2f';
            this.ctx.beginPath();
            this.ctx.ellipse(eyeX + 0.5 * scale, y + side * 0.3 * scale, 1.4 * scale, 0.65 * scale, -side * 0.25, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = '#1d2021';
            this.ctx.lineWidth = 2.1 * scale;
            this.ctx.lineCap = 'round';
            this.ctx.beginPath();
            this.ctx.moveTo(eyeX - 3.2 * scale, y + side * 2.8 * scale);
            this.ctx.lineTo(eyeX + 3.4 * scale, y - side * 1.9 * scale);
            this.ctx.stroke();
        });
    }
    drawCrashedEyes(radius, jawAngle) {
        const scale = this.gridSize / 20;
        const eyeX = radius * 0.12;
        const eyeY = Math.max(radius * 0.52, Math.sin(jawAngle) * radius * 0.65 + 2.4 * scale);
        const arm = 2.1 * scale;
        this.ctx.strokeStyle = '#1d2021';
        this.ctx.lineWidth = 1.9 * scale;
        this.ctx.lineCap = 'round';
        [-1, 1].forEach(side => {
            const y = side * eyeY;
            this.ctx.beginPath();
            this.ctx.moveTo(eyeX - arm, y - arm);
            this.ctx.lineTo(eyeX + arm, y + arm);
            this.ctx.moveTo(eyeX - arm, y + arm);
            this.ctx.lineTo(eyeX + arm, y - arm);
            this.ctx.stroke();
        });
    }
}
//# sourceMappingURL=GameRenderer.js.map