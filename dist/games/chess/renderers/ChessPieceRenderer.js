export class ChessPieceRenderer {
    render(ctx, piece, cx, cy, cellSize, theme, scale = 1) {
        const s = cellSize * 0.45 * scale;
        const isWhite = piece.color === 'w';
        const style = this.buildStyle(isWhite, theme);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, s * 0.87, s * 0.78, s * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.5, cellSize * 0.036);
        if (piece.type === 'p') {
            this.drawPawn(ctx, s, style);
        }
        else if (piece.type === 'r') {
            this.drawRook(ctx, s, style);
        }
        else if (piece.type === 'n') {
            this.drawKnight(ctx, s, style);
        }
        else if (piece.type === 'b') {
            this.drawBishop(ctx, s, style);
        }
        else if (piece.type === 'q') {
            this.drawQueen(ctx, s, style);
        }
        else {
            this.drawKing(ctx, s, style);
        }
        ctx.restore();
    }
    buildStyle(isWhite, theme) {
        if (isWhite) {
            return {
                bodyLight: '#fffdf5',
                bodyMain: this.mixHex('#fbf1c7', theme.whiteGlow, 0.1),
                bodyDark: this.mixHex('#d5c4a1', theme.whiteTrim, 0.18),
                outline: '#181818',
                innerDetail: '#181818',
                accentTrim: theme.whiteTrim
            };
        }
        return {
            bodyLight: this.mixHex('#3c3836', theme.blackTint, 0.42),
            bodyMain: this.mixHex('#1d2021', theme.blackTint, 0.48),
            bodyDark: '#0f1011',
            outline: '#121314',
            innerDetail: this.mixHex('#ebdbb2', theme.blackRim, 0.22),
            accentTrim: theme.blackTrim
        };
    }
    createFill(ctx, s, style) {
        const grad = ctx.createLinearGradient(-s * 0.65, -s * 0.65, s * 0.7, s * 0.85);
        grad.addColorStop(0, style.bodyLight);
        grad.addColorStop(0.55, style.bodyMain);
        grad.addColorStop(1, style.bodyDark);
        return grad;
    }
    drawPawn(ctx, s, style) {
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.strokeStyle = style.outline;
        ctx.beginPath();
        ctx.moveTo(-s * 0.62, s * 0.82);
        ctx.lineTo(s * 0.62, s * 0.82);
        ctx.quadraticCurveTo(s * 0.62, s * 0.56, s * 0.42, s * 0.46);
        ctx.quadraticCurveTo(s * 0.26, s * 0.28, s * 0.24, s * 0.02);
        ctx.lineTo(s * 0.34, -s * 0.03);
        ctx.lineTo(s * 0.34, -s * 0.12);
        ctx.lineTo(s * 0.18, -s * 0.14);
        ctx.arc(0, -s * 0.41, s * 0.32, 0.52, Math.PI - 0.52, true);
        ctx.lineTo(-s * 0.34, -s * 0.12);
        ctx.lineTo(-s * 0.34, -s * 0.03);
        ctx.lineTo(-s * 0.24, s * 0.02);
        ctx.quadraticCurveTo(-s * 0.26, s * 0.28, -s * 0.42, s * 0.46);
        ctx.quadraticCurveTo(-s * 0.62, s * 0.56, -s * 0.62, s * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.lineWidth *= 0.78;
        ctx.beginPath();
        ctx.moveTo(-s * 0.54, s * 0.71);
        ctx.lineTo(s * 0.54, s * 0.71);
        ctx.moveTo(-s * 0.39, s * 0.48);
        ctx.lineTo(s * 0.39, s * 0.48);
        ctx.moveTo(-s * 0.23, s * 0.02);
        ctx.lineTo(s * 0.23, s * 0.02);
        ctx.stroke();
        ctx.restore();
    }
    drawRook(ctx, s, style) {
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.strokeStyle = style.outline;
        ctx.beginPath();
        ctx.moveTo(-s * 0.7, s * 0.82);
        ctx.lineTo(s * 0.7, s * 0.82);
        ctx.lineTo(s * 0.7, s * 0.69);
        ctx.lineTo(-s * 0.7, s * 0.69);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.6, s * 0.69);
        ctx.lineTo(s * 0.6, s * 0.69);
        ctx.lineTo(s * 0.54, s * 0.55);
        ctx.lineTo(-s * 0.54, s * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.54, s * 0.55);
        ctx.lineTo(-s * 0.43, s * 0.41);
        ctx.lineTo(-s * 0.41, -s * 0.22);
        ctx.lineTo(s * 0.41, -s * 0.22);
        ctx.lineTo(s * 0.43, s * 0.41);
        ctx.lineTo(s * 0.54, s * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.56, -s * 0.35);
        ctx.lineTo(-s * 0.56, -s * 0.69);
        ctx.lineTo(-s * 0.33, -s * 0.69);
        ctx.lineTo(-s * 0.33, -s * 0.52);
        ctx.lineTo(-s * 0.13, -s * 0.52);
        ctx.lineTo(-s * 0.13, -s * 0.69);
        ctx.lineTo(s * 0.13, -s * 0.69);
        ctx.lineTo(s * 0.13, -s * 0.52);
        ctx.lineTo(s * 0.33, -s * 0.52);
        ctx.lineTo(s * 0.33, -s * 0.69);
        ctx.lineTo(s * 0.56, -s * 0.69);
        ctx.lineTo(s * 0.56, -s * 0.35);
        ctx.lineTo(s * 0.41, -s * 0.22);
        ctx.lineTo(-s * 0.41, -s * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.lineWidth *= 0.8;
        ctx.beginPath();
        ctx.moveTo(-s * 0.54, s * 0.69);
        ctx.lineTo(s * 0.54, s * 0.69);
        ctx.moveTo(-s * 0.48, s * 0.55);
        ctx.lineTo(s * 0.48, s * 0.55);
        ctx.moveTo(-s * 0.43, s * 0.41);
        ctx.lineTo(s * 0.43, s * 0.41);
        ctx.moveTo(-s * 0.41, -s * 0.22);
        ctx.lineTo(s * 0.41, -s * 0.22);
        ctx.moveTo(-s * 0.54, -s * 0.35);
        ctx.lineTo(s * 0.54, -s * 0.35);
        ctx.stroke();
        ctx.restore();
    }
    drawKnight(ctx, s, style) {
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.strokeStyle = style.outline;
        ctx.beginPath();
        ctx.moveTo(-s * 0.44, s * 0.82);
        ctx.lineTo(s * 0.66, s * 0.82);
        ctx.quadraticCurveTo(s * 0.68, s * 0.14, s * 0.36, -s * 0.3);
        ctx.quadraticCurveTo(s * 0.2, -s * 0.56, -s * 0.04, -s * 0.64);
        ctx.lineTo(-s * 0.14, -s * 0.81);
        ctx.lineTo(-s * 0.21, -s * 0.64);
        ctx.lineTo(-s * 0.35, -s * 0.79);
        ctx.lineTo(-s * 0.34, -s * 0.57);
        ctx.quadraticCurveTo(-s * 0.58, -s * 0.38, -s * 0.72, -s * 0.06);
        ctx.quadraticCurveTo(-s * 0.76, s * 0.12, -s * 0.56, s * 0.2);
        ctx.quadraticCurveTo(-s * 0.4, s * 0.22, -s * 0.28, s * 0.06);
        ctx.quadraticCurveTo(-s * 0.12, -s * 0.04, 0, s * 0.02);
        ctx.quadraticCurveTo(s * 0.02, s * 0.28, -s * 0.36, s * 0.5);
        ctx.quadraticCurveTo(-s * 0.48, s * 0.6, -s * 0.44, s * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.fillStyle = style.innerDetail;
        ctx.lineWidth *= 0.82;
        ctx.beginPath();
        ctx.moveTo(-s * 0.42, s * 0.71);
        ctx.lineTo(s * 0.64, s * 0.71);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s * 0.12, -s * 0.5);
        ctx.quadraticCurveTo(s * 0.44, -s * 0.14, s * 0.54, s * 0.62);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-s * 0.38, -s * 0.34, s * 0.05, s * 0.085, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-s * 0.61, s * 0.05, s * 0.044, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    drawBishop(ctx, s, style) {
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.strokeStyle = style.outline;
        ctx.beginPath();
        ctx.moveTo(-s * 0.7, s * 0.76);
        ctx.quadraticCurveTo(-s * 0.38, s * 0.64, 0, s * 0.74);
        ctx.quadraticCurveTo(s * 0.38, s * 0.64, s * 0.7, s * 0.76);
        ctx.lineTo(s * 0.64, s * 0.86);
        ctx.quadraticCurveTo(s * 0.32, s * 0.76, 0, s * 0.84);
        ctx.quadraticCurveTo(-s * 0.32, s * 0.76, -s * 0.64, s * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.44, s * 0.58);
        ctx.lineTo(s * 0.44, s * 0.58);
        ctx.lineTo(s * 0.38, s * 0.44);
        ctx.quadraticCurveTo(s * 0.64, s * 0.1, s * 0.3, -s * 0.26);
        ctx.quadraticCurveTo(s * 0.16, -s * 0.42, 0, -s * 0.52);
        ctx.quadraticCurveTo(-s * 0.16, -s * 0.42, -s * 0.3, -s * 0.26);
        ctx.quadraticCurveTo(-s * 0.64, s * 0.1, -s * 0.38, s * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -s * 0.65, s * 0.125, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.lineWidth *= 0.84;
        ctx.beginPath();
        ctx.moveTo(-s * 0.37, s * 0.44);
        ctx.lineTo(s * 0.37, s * 0.44);
        ctx.moveTo(-s * 0.32, s * 0.3);
        ctx.lineTo(s * 0.32, s * 0.3);
        ctx.moveTo(0, -s * 0.22);
        ctx.lineTo(0, s * 0.04);
        ctx.moveTo(-s * 0.13, -s * 0.1);
        ctx.lineTo(s * 0.13, -s * 0.1);
        ctx.stroke();
        ctx.restore();
    }
    drawQueen(ctx, s, style) {
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.strokeStyle = style.outline;
        const orbs = [
            [-s * 0.72, -s * 0.38],
            [-s * 0.39, -s * 0.54],
            [0, -s * 0.6],
            [s * 0.39, -s * 0.54],
            [s * 0.72, -s * 0.38]
        ];
        orbs.forEach(([ox, oy]) => {
            ctx.beginPath();
            ctx.arc(ox, oy, s * 0.105, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-s * 0.54, s * 0.78);
        ctx.quadraticCurveTo(0, s * 0.89, s * 0.54, s * 0.78);
        ctx.lineTo(s * 0.58, s * 0.54);
        ctx.lineTo(s * 0.7, -s * 0.29);
        ctx.lineTo(s * 0.39, s * 0.14);
        ctx.lineTo(s * 0.37, -s * 0.44);
        ctx.lineTo(s * 0.14, s * 0.1);
        ctx.lineTo(0, -s * 0.5);
        ctx.lineTo(-s * 0.14, s * 0.1);
        ctx.lineTo(-s * 0.37, -s * 0.44);
        ctx.lineTo(-s * 0.39, s * 0.14);
        ctx.lineTo(-s * 0.7, -s * 0.29);
        ctx.lineTo(-s * 0.58, s * 0.54);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.lineWidth *= 0.82;
        ctx.beginPath();
        ctx.moveTo(-s * 0.55, s * 0.52);
        ctx.quadraticCurveTo(0, s * 0.63, s * 0.55, s * 0.52);
        ctx.moveTo(-s * 0.54, s * 0.65);
        ctx.quadraticCurveTo(0, s * 0.76, s * 0.54, s * 0.65);
        ctx.stroke();
        ctx.restore();
    }
    drawKing(ctx, s, style) {
        ctx.strokeStyle = style.outline;
        ctx.lineWidth *= 1.15;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.44);
        ctx.lineTo(0, -s * 0.8);
        ctx.moveTo(-s * 0.18, -s * 0.64);
        ctx.lineTo(s * 0.18, -s * 0.64);
        ctx.stroke();
        ctx.lineWidth /= 1.15;
        ctx.fillStyle = this.createFill(ctx, s, style);
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.18);
        ctx.quadraticCurveTo(s * 0.22, -s * 0.44, 0, -s * 0.5);
        ctx.quadraticCurveTo(-s * 0.22, -s * 0.44, 0, -s * 0.18);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.54, s * 0.78);
        ctx.quadraticCurveTo(0, s * 0.89, s * 0.54, s * 0.78);
        ctx.lineTo(s * 0.58, s * 0.52);
        ctx.quadraticCurveTo(s * 0.9, s * 0.04, s * 0.6, -s * 0.26);
        ctx.quadraticCurveTo(s * 0.28, -s * 0.44, 0, -s * 0.12);
        ctx.quadraticCurveTo(-s * 0.28, -s * 0.44, -s * 0.6, -s * 0.26);
        ctx.quadraticCurveTo(-s * 0.9, s * 0.04, -s * 0.58, s * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.strokeStyle = style.innerDetail;
        ctx.lineWidth *= 0.82;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.12);
        ctx.lineTo(0, s * 0.46);
        ctx.moveTo(-s * 0.55, s * 0.46);
        ctx.quadraticCurveTo(0, s * 0.34, s * 0.55, s * 0.46);
        ctx.moveTo(-s * 0.55, s * 0.57);
        ctx.quadraticCurveTo(0, s * 0.68, s * 0.55, s * 0.57);
        ctx.moveTo(-s * 0.54, s * 0.68);
        ctx.quadraticCurveTo(0, s * 0.79, s * 0.54, s * 0.68);
        ctx.stroke();
        ctx.restore();
    }
    hexToRgb(hex) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }
    mixHex(baseHex, tintHex, ratio) {
        const base = this.hexToRgb(baseHex);
        const tint = this.hexToRgb(tintHex);
        const r = Math.round(base.r + (tint.r - base.r) * ratio);
        const g = Math.round(base.g + (tint.g - base.g) * ratio);
        const b = Math.round(base.b + (tint.b - base.b) * ratio);
        return `rgb(${r}, ${g}, ${b})`;
    }
}
//# sourceMappingURL=ChessPieceRenderer.js.map