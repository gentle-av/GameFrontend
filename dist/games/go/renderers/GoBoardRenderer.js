const GTP_COLUMNS = 'ABCDEFGHJKLMNOPQRST';
export class GoBoardRenderer {
    constructor(canvas, autoResize = true) {
        this.margin = 28;
        this.cellStep = 32;
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('2D context unavailable');
        }
        this.ctx = context;
        if (autoResize) {
            this.setupResolution();
            window.addEventListener('resize', () => this.setupResolution());
        }
    }
    setupResolution() {
        const rect = this.canvas.getBoundingClientRect();
        const displaySize = rect.width > 0 ? rect.width : 520;
        const dpr = window.devicePixelRatio || 1;
        const pixelSize = Math.round(displaySize * dpr);
        if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
            this.canvas.width = pixelSize;
            this.canvas.height = pixelSize;
        }
    }
    getPointFromClient(clientX, clientY, boardSize) {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            return null;
        }
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const px = (clientX - rect.left) * scaleX;
        const py = (clientY - rect.top) * scaleY;
        this.updateMetrics(boardSize);
        const gx = Math.round((px - this.margin) / this.cellStep);
        const gy = Math.round((py - this.margin) / this.cellStep);
        if (gx < 0 || gx >= boardSize || gy < 0 || gy >= boardSize) {
            return null;
        }
        const centerX = this.margin + gx * this.cellStep;
        const centerY = this.margin + gy * this.cellStep;
        if (Math.hypot(px - centerX, py - centerY) > this.cellStep * 0.48) {
            return null;
        }
        return { x: gx, y: gy };
    }
    render(rules, hoverPoint, canInteract, bannerText, hintPoint = null, now = performance.now()) {
        const boardSize = rules.getSize();
        const size = this.canvas.width;
        this.updateMetrics(boardSize);
        const ctx = this.ctx;
        ctx.save();
        ctx.clearRect(0, 0, size, size);
        const woodGrad = ctx.createLinearGradient(0, 0, size, size);
        woodGrad.addColorStop(0, '#5a4328');
        woodGrad.addColorStop(0.5, '#4b3720');
        woodGrad.addColorStop(1, '#3b2b19');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(0, 0, size, size);
        const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.25, size / 2, size / 2, size * 0.72);
        vignette.addColorStop(0, 'rgba(250, 189, 47, 0.05)');
        vignette.addColorStop(1, 'rgba(15, 16, 17, 0.45)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = 'rgba(215, 153, 33, 0.35)';
        ctx.lineWidth = Math.max(2, size * 0.005);
        ctx.strokeRect(this.margin * 0.32, this.margin * 0.32, size - this.margin * 0.64, size - this.margin * 0.64);
        this.drawGrid(boardSize);
        this.drawStarPoints(boardSize);
        this.drawCoordinates(boardSize);
        const lastMove = rules.getLastMove();
        const lastPt = lastMove?.point ?? null;
        if (canInteract &&
            hoverPoint &&
            rules.canPlayAt(hoverPoint.x, hoverPoint.y, rules.getTurn())) {
            const hx = this.margin + hoverPoint.x * this.cellStep;
            const hy = this.margin + hoverPoint.y * this.cellStep;
            this.drawStone(hx, hy, rules.getTurn(), 0.44);
        }
        for (let y = 0; y < boardSize; y++) {
            for (let x = 0; x < boardSize; x++) {
                const stone = rules.getStone(x, y);
                if (!stone) {
                    continue;
                }
                const cx = this.margin + x * this.cellStep;
                const cy = this.margin + y * this.cellStep;
                this.drawStone(cx, cy, stone, 1);
                if (lastPt && lastPt.x === x && lastPt.y === y) {
                    this.drawLastMoveMarker(cx, cy, stone);
                }
            }
        }
        if (hintPoint) {
            this.drawHintMarker(hintPoint, now);
        }
        if (bannerText) {
            this.drawResultBanner(size, bannerText);
        }
        ctx.restore();
    }
    drawHintMarker(point, now) {
        const cx = this.margin + point.x * this.cellStep;
        const cy = this.margin + point.y * this.cellStep;
        const pulse = 1 + Math.sin(now * 0.007) * 0.14;
        const r = this.cellStep * 0.38 * pulse;
        const ctx = this.ctx;
        ctx.save();
        const glow = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.45);
        glow.addColorStop(0, 'rgba(184, 187, 38, 0.72)');
        glow.addColorStop(0.65, 'rgba(250, 189, 47, 0.32)');
        glow.addColorStop(1, 'rgba(250, 189, 47, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b8bb26';
        ctx.lineWidth = Math.max(2, this.cellStep * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.arc(cx, cy, this.cellStep * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    updateMetrics(boardSize) {
        const size = this.canvas.width;
        this.margin = Math.round(size * (boardSize === 19 ? 0.062 : 0.082));
        this.cellStep = (size - this.margin * 2) / (boardSize - 1);
    }
    drawGrid(boardSize) {
        const ctx = this.ctx;
        const start = this.margin;
        const end = this.margin + this.cellStep * (boardSize - 1);
        ctx.save();
        ctx.strokeStyle = 'rgba(235, 219, 178, 0.38)';
        ctx.lineWidth = Math.max(1, this.cellStep * 0.036);
        for (let i = 0; i < boardSize; i++) {
            const pos = start + i * this.cellStep;
            ctx.beginPath();
            ctx.moveTo(start, pos);
            ctx.lineTo(end, pos);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(pos, start);
            ctx.lineTo(pos, end);
            ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(251, 241, 199, 0.62)';
        ctx.lineWidth = Math.max(1.5, this.cellStep * 0.055);
        ctx.strokeRect(start, start, end - start, end - start);
        ctx.restore();
    }
    drawStarPoints(boardSize) {
        const coords = boardSize === 9 ? [2, 4, 6] : boardSize === 13 ? [3, 6, 9] : [3, 9, 15];
        const radius = Math.max(2.5, this.cellStep * 0.11);
        this.ctx.save();
        this.ctx.fillStyle = '#ebdbb2';
        for (const gx of coords) {
            for (const gy of coords) {
                if (boardSize === 9 && (gx === 4) !== (gy === 4)) {
                    continue;
                }
                const cx = this.margin + gx * this.cellStep;
                const cy = this.margin + gy * this.cellStep;
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }
        this.ctx.restore();
    }
    drawCoordinates(boardSize) {
        const ctx = this.ctx;
        const fontSize = Math.max(9, Math.round(this.margin * 0.36));
        ctx.save();
        ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(235, 219, 178, 0.72)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const topOffset = this.margin * 0.44;
        const bottomOffset = this.canvas.width - this.margin * 0.44;
        for (let i = 0; i < boardSize; i++) {
            const pos = this.margin + i * this.cellStep;
            const letter = GTP_COLUMNS[i] ?? '';
            const num = (boardSize - i).toString();
            ctx.fillText(letter, pos, topOffset);
            ctx.fillText(letter, pos, bottomOffset);
            ctx.fillText(num, topOffset, pos);
            ctx.fillText(num, bottomOffset, pos);
        }
        ctx.restore();
    }
    drawStone(cx, cy, color, alpha) {
        const ctx = this.ctx;
        const r = this.cellStep * 0.455;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (alpha >= 0.9) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
            ctx.shadowBlur = r * 0.38;
            ctx.shadowOffsetX = r * 0.12;
            ctx.shadowOffsetY = r * 0.16;
        }
        const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.08, cx, cy, r);
        if (color === 'black') {
            grad.addColorStop(0, '#665c54');
            grad.addColorStop(0.32, '#282828');
            grad.addColorStop(1, '#101213');
        }
        else {
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.65, '#fbf1c7');
            grad.addColorStop(1, '#bdae93');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = color === 'black' ? '#0d0e0f' : '#928374';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.stroke();
        ctx.restore();
    }
    drawLastMoveMarker(cx, cy, color) {
        const ctx = this.ctx;
        const r = this.cellStep * 0.19;
        ctx.save();
        ctx.strokeStyle = color === 'black' ? '#fabd2f' : '#cc241d';
        ctx.lineWidth = Math.max(1.8, this.cellStep * 0.065);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    drawResultBanner(size, text) {
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = 'rgba(20, 22, 23, 0.72)';
        const boxH = Math.round(size * 0.14);
        const boxY = Math.round((size - boxH) / 2);
        ctx.fillRect(0, boxY, size, boxH);
        ctx.strokeStyle = '#fe8019';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, boxY, size - 4, boxH);
        const fontSize = Math.max(15, Math.round(size * 0.046));
        ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
        ctx.fillStyle = '#fabd2f';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, size / 2, size / 2);
        ctx.restore();
    }
}
//# sourceMappingURL=GoBoardRenderer.js.map