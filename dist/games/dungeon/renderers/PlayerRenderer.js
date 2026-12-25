export class PlayerRenderer {
    render(ctx, player, visualPos, gridSize, phase, deathProgress, descentProgress = 0) {
        const descendT = Math.min(1, Math.max(0, descentProgress));
        const descendEase = descendT * descendT;
        const half = gridSize / 2;
        const cx = visualPos.x * gridSize + half;
        const cy = visualPos.y * gridSize + half + descendEase * gridSize * 0.24;
        const shrink = (1 - Math.min(1, deathProgress * 1.4) * 0.32) * (1 - descendEase * 0.68);
        const breathe = 1 + Math.sin(phase * 3.1) * 0.04 * (1 - descendT);
        const radius = gridSize * 0.4 * breathe * shrink;
        const shadowAlpha = Math.max(0.2, 1 - deathProgress * 0.7) * (1 - descendEase);
        if (shadowAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = shadowAlpha;
            ctx.fillStyle = 'rgba(8, 10, 10, 0.62)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + radius * 0.72, radius * 0.95, radius * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0.25, 1 - deathProgress * 0.7) * (1 - descendEase * 0.95);
        const dir = player.facingX >= 0 ? 1 : -1;
        const kind = player.heroClass ?? 'KNIGHT';
        if (kind === 'KNIGHT') {
            this.drawKnight(ctx, cx, cy, radius, gridSize, dir, player.atk, player.def, phase);
        }
        else if (kind === 'RANGER') {
            this.drawRanger(ctx, cx, cy, radius, gridSize, dir, phase);
        }
        else if (kind === 'DWARF') {
            this.drawDwarf(ctx, cx, cy, radius, gridSize, dir, player.atk);
        }
        else {
            this.drawMage(ctx, cx, cy, radius, gridSize, dir, phase);
        }
        ctx.restore();
    }
    drawKnight(ctx, cx, cy, r, gridSize, dir, atk, def, phase) {
        ctx.fillStyle = '#d65d0e';
        ctx.beginPath();
        ctx.moveTo(cx - dir * r * 0.2, cy - r * 0.35);
        ctx.lineTo(cx - dir * r * 0.95, cy + r * 0.55);
        ctx.lineTo(cx - dir * r * 0.15, cy + r * 0.55);
        ctx.closePath();
        ctx.fill();
        const armorGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.3, 1, cx, cy, r);
        armorGrad.addColorStop(0, '#ebdbb2');
        armorGrad.addColorStop(0.55, '#a89984');
        armorGrad.addColorStop(1, '#504945');
        ctx.fillStyle = armorGrad;
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.065);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 1.05);
        ctx.quadraticCurveTo(cx - dir * r * 0.45, cy - r * 0.95, cx - dir * r * 0.55, cy - r * 0.55);
        ctx.lineTo(cx, cy - r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1d2021';
        ctx.fillRect(cx + dir * r * 0.05 - r * 0.25, cy - r * 0.14, r * 0.62, r * 0.18);
        ctx.fillRect(cx + dir * r * 0.14, cy - r * 0.14, r * 0.16, r * 0.44);
        const swordSwing = Math.sin(phase * 3.5) * 0.08;
        ctx.save();
        ctx.translate(cx + dir * r * 0.72, cy + r * 0.12);
        ctx.rotate(dir * (0.35 + swordSwing));
        const bladeLen = atk >= 6 ? r * 1.15 : r * 0.92;
        ctx.strokeStyle = atk >= 6 ? '#fabd2f' : '#fbf1c7';
        ctx.lineWidth = Math.max(2, gridSize * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, r * 0.15);
        ctx.lineTo(0, -bladeLen);
        ctx.stroke();
        ctx.strokeStyle = '#fe8019';
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, 0);
        ctx.lineTo(r * 0.24, 0);
        ctx.stroke();
        ctx.restore();
        const shieldX = cx - dir * r * 0.52;
        const shieldY = cy + r * 0.18;
        ctx.fillStyle = def >= 3 ? '#458588' : '#83a598';
        ctx.strokeStyle = def >= 3 ? '#fabd2f' : '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.06);
        ctx.beginPath();
        ctx.arc(shieldX, shieldY, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    renderDeathPortrait(ctx, heroClass, width, height) {
        ctx.save();
        ctx.clearRect(0, 0, width, height);
        const bg = ctx.createRadialGradient(width * 0.5, height * 0.42, width * 0.06, width * 0.5, height * 0.5, width * 0.62);
        const accent = heroClass === 'KNIGHT'
            ? 'rgba(254, 128, 25, 0.24)'
            : heroClass === 'RANGER'
                ? 'rgba(142, 192, 124, 0.22)'
                : heroClass === 'DWARF'
                    ? 'rgba(250, 189, 47, 0.24)'
                    : 'rgba(211, 134, 155, 0.26)';
        bg.addColorStop(0, accent);
        bg.addColorStop(0.55, 'rgba(29, 32, 33, 0.92)');
        bg.addColorStop(1, '#141617');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        const floorY = height * 0.78;
        ctx.strokeStyle = '#3c3836';
        ctx.lineWidth = Math.max(2, height * 0.018);
        ctx.beginPath();
        ctx.moveTo(width * 0.1, floorY);
        ctx.lineTo(width * 0.9, floorY);
        ctx.stroke();
        ctx.fillStyle = 'rgba(8, 10, 10, 0.72)';
        ctx.beginPath();
        ctx.ellipse(width * 0.5, floorY + height * 0.02, width * 0.34, height * 0.055, 0, 0, Math.PI * 2);
        ctx.fill();
        const cx = width * 0.5;
        const cy = height * 0.56;
        const unit = Math.min(width, height) * 0.34;
        if (heroClass === 'KNIGHT') {
            this.drawDeadKnightScene(ctx, cx, cy, floorY, unit);
        }
        else if (heroClass === 'RANGER') {
            this.drawDeadRangerScene(ctx, cx, cy, floorY, unit);
        }
        else if (heroClass === 'DWARF') {
            this.drawDeadDwarfScene(ctx, cx, cy, floorY, unit);
        }
        else {
            this.drawDeadMageScene(ctx, cx, cy, floorY, unit);
        }
        ctx.restore();
    }
    drawDeadKnightScene(ctx, cx, cy, floorY, u) {
        ctx.fillStyle = '#9d0006';
        ctx.beginPath();
        ctx.moveTo(cx - u * 0.95, floorY - u * 0.04);
        ctx.quadraticCurveTo(cx - u * 0.25, cy + u * 0.1, cx + u * 0.55, floorY - u * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#a89984';
        ctx.lineWidth = Math.max(3, u * 0.11);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.35, floorY - u * 0.06);
        ctx.lineTo(cx + u * 0.92, floorY - u * 0.44);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.98, floorY - u * 0.26);
        ctx.lineTo(cx + u * 1.26, floorY - u * 0.06);
        ctx.stroke();
        ctx.strokeStyle = '#fe8019';
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.32, floorY - u * 0.22);
        ctx.lineTo(cx + u * 0.56, floorY + u * 0.04);
        ctx.stroke();
        ctx.save();
        ctx.translate(cx - u * 0.18, floorY - u * 0.34);
        ctx.rotate(-0.32);
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.moveTo(-u * 0.05, -u * 0.42);
        ctx.quadraticCurveTo(-u * 0.52, -u * 0.58, -u * 0.62, -u * 0.18);
        ctx.lineTo(-u * 0.14, -u * 0.26);
        ctx.closePath();
        ctx.fill();
        const helmGrad = ctx.createLinearGradient(0, -u * 0.45, 0, u * 0.45);
        helmGrad.addColorStop(0, '#d5c4a1');
        helmGrad.addColorStop(1, '#504945');
        ctx.fillStyle = helmGrad;
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(2, u * 0.06);
        ctx.beginPath();
        ctx.arc(0, 0, u * 0.44, Math.PI, 0);
        ctx.lineTo(u * 0.44, u * 0.34);
        ctx.lineTo(-u * 0.44, u * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d2021';
        ctx.fillRect(-u * 0.28, -u * 0.04, u * 0.56, u * 0.1);
        ctx.strokeStyle = '#fb4934';
        ctx.lineWidth = Math.max(1.6, u * 0.045);
        ctx.beginPath();
        ctx.moveTo(u * 0.06, -u * 0.32);
        ctx.lineTo(u * 0.2, -u * 0.1);
        ctx.lineTo(u * 0.12, u * 0.14);
        ctx.stroke();
        ctx.restore();
    }
    drawDeadRangerScene(ctx, cx, cy, floorY, u) {
        ctx.strokeStyle = '#a89984';
        ctx.lineWidth = Math.max(3, u * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.2, floorY - u * 0.06);
        ctx.lineTo(cx + u * 1.15, floorY - u * 0.34);
        ctx.stroke();
        const ember = ctx.createRadialGradient(cx + u * 1.18, floorY - u * 0.36, 1, cx + u * 1.18, floorY - u * 0.36, u * 0.34);
        ember.addColorStop(0, 'rgba(251, 73, 52, 0.85)');
        ember.addColorStop(0.5, 'rgba(254, 128, 25, 0.3)');
        ember.addColorStop(1, 'rgba(254, 128, 25, 0)');
        ctx.fillStyle = ember;
        ctx.beginPath();
        ctx.arc(cx + u * 1.18, floorY - u * 0.36, u * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fabd2f';
        ctx.lineWidth = Math.max(2, u * 0.06);
        ctx.beginPath();
        ctx.moveTo(cx - u * 1.05, floorY - u * 0.32);
        ctx.lineTo(cx - u * 0.32, floorY - u * 0.08);
        ctx.stroke();
        ctx.save();
        ctx.translate(cx - u * 0.1, floorY - u * 0.28);
        ctx.rotate(0.24);
        ctx.fillStyle = '#427b58';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(2, u * 0.06);
        ctx.beginPath();
        ctx.moveTo(-u * 0.58, u * 0.28);
        ctx.quadraticCurveTo(-u * 0.15, -u * 0.58, u * 0.54, u * 0.22);
        ctx.quadraticCurveTo(0, u * 0.38, -u * 0.58, u * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d2021';
        ctx.beginPath();
        ctx.ellipse(u * 0.08, u * 0.06, u * 0.26, u * 0.18, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        void cy;
    }
    drawDeadDwarfScene(ctx, cx, cy, floorY, u) {
        ctx.strokeStyle = '#7c5338';
        ctx.lineWidth = Math.max(3.5, u * 0.11);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.24, floorY - u * 0.06);
        ctx.lineTo(cx + u * 1.12, floorY - u * 0.42);
        ctx.stroke();
        ctx.fillStyle = '#928374';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(2, u * 0.06);
        ctx.beginPath();
        ctx.arc(cx + u * 0.96, floorY - u * 0.35, u * 0.32, -0.3, Math.PI * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(cx - u * 0.18, floorY - u * 0.3);
        ctx.rotate(-0.28);
        ctx.fillStyle = '#d65d0e';
        ctx.beginPath();
        ctx.ellipse(0, u * 0.22, u * 0.48, u * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7c6f64';
        ctx.beginPath();
        ctx.arc(0, 0, u * 0.42, Math.PI, 0);
        ctx.lineTo(u * 0.42, u * 0.16);
        ctx.lineTo(-u * 0.42, u * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d79921';
        ctx.beginPath();
        ctx.moveTo(-u * 0.38, -u * 0.14);
        ctx.lineTo(-u * 0.72, -u * 0.46);
        ctx.lineTo(-u * 0.24, -u * 0.28);
        ctx.moveTo(u * 0.38, -u * 0.14);
        ctx.lineTo(u * 0.56, -u * 0.32);
        ctx.lineTo(u * 0.24, -u * 0.28);
        ctx.fill();
        ctx.restore();
        void cy;
    }
    drawDeadMageScene(ctx, cx, cy, floorY, u) {
        ctx.strokeStyle = '#7c5338';
        ctx.lineWidth = Math.max(3, u * 0.095);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - u * 1.12, floorY - u * 0.06);
        ctx.lineTo(cx + u * 0.15, floorY - u * 0.16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + u * 0.28, floorY - u * 0.12);
        ctx.lineTo(cx + u * 1.15, floorY - u * 0.28);
        ctx.stroke();
        const orbGlow = ctx.createRadialGradient(cx + u * 1.18, floorY - u * 0.3, 1, cx + u * 1.18, floorY - u * 0.3, u * 0.32);
        orbGlow.addColorStop(0, 'rgba(211, 134, 155, 0.75)');
        orbGlow.addColorStop(1, 'rgba(211, 134, 155, 0)');
        ctx.fillStyle = orbGlow;
        ctx.beginPath();
        ctx.arc(cx + u * 1.18, floorY - u * 0.3, u * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8f3f71';
        ctx.beginPath();
        ctx.arc(cx + u * 1.18, floorY - u * 0.3, u * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(cx - u * 0.08, floorY - u * 0.2);
        ctx.rotate(0.22);
        ctx.fillStyle = '#8f3f71';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(2, u * 0.06);
        ctx.beginPath();
        ctx.ellipse(0, u * 0.1, u * 0.62, u * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-u * 0.36, u * 0.08);
        ctx.quadraticCurveTo(-u * 0.18, -u * 0.56, u * 0.34, -u * 0.64);
        ctx.lineTo(u * 0.36, u * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fabd2f';
        ctx.fillRect(-u * 0.34, -u * 0.02, u * 0.68, u * 0.08);
        ctx.restore();
        void cy;
    }
    drawRanger(ctx, cx, cy, r, gridSize, dir, phase) {
        ctx.fillStyle = '#689d6a';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.065);
        ctx.beginPath();
        ctx.moveTo(cx - dir * r * 0.2, cy - r * 0.92);
        ctx.lineTo(cx + dir * r * 0.82, cy + r * 0.68);
        ctx.lineTo(cx - dir * r * 0.88, cy + r * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#282828';
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.12, cy - r * 0.12, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b8bb26';
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.06, cy - r * 0.14, r * 0.1, 0, Math.PI * 2);
        ctx.arc(cx + dir * r * 0.34, cy - r * 0.14, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        const torchX = cx + dir * r * 0.78;
        const torchY = cy - r * 0.08;
        ctx.strokeStyle = '#a89984';
        ctx.lineWidth = Math.max(1.8, gridSize * 0.08);
        ctx.beginPath();
        ctx.moveTo(torchX, torchY + r * 0.55);
        ctx.lineTo(torchX, torchY - r * 0.15);
        ctx.stroke();
        const flicker = 1 + Math.sin(phase * 11) * 0.16;
        const flameGrad = ctx.createRadialGradient(torchX, torchY - r * 0.3, 1, torchX, torchY - r * 0.3, r * 0.42 * flicker);
        flameGrad.addColorStop(0, '#fbf1c7');
        flameGrad.addColorStop(0.5, '#fabd2f');
        flameGrad.addColorStop(1, 'rgba(254, 128, 25, 0)');
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.arc(torchX, torchY - r * 0.3, r * 0.42 * flicker, 0, Math.PI * 2);
        ctx.fill();
    }
    drawDwarf(ctx, cx, cy, r, gridSize, dir, atk) {
        ctx.fillStyle = '#928374';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.065);
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.08, r * 0.84, Math.PI, 0);
        ctx.lineTo(cx + r * 0.84, cy + r * 0.35);
        ctx.lineTo(cx - r * 0.84, cy + r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fabd2f';
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.65, cy - r * 0.45);
        ctx.lineTo(cx - r * 1.05, cy - r * 0.85);
        ctx.lineTo(cx - r * 0.45, cy - r * 0.68);
        ctx.moveTo(cx + r * 0.65, cy - r * 0.45);
        ctx.lineTo(cx + r * 1.05, cy - r * 0.85);
        ctx.lineTo(cx + r * 0.45, cy - r * 0.68);
        ctx.fill();
        ctx.fillStyle = '#fe8019';
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.68, cy + r * 0.05);
        ctx.quadraticCurveTo(cx, cy + r * 1.05, cx + r * 0.68, cy + r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d2021';
        const eyeShift = dir * r * 0.16;
        ctx.beginPath();
        ctx.arc(cx - r * 0.22 + eyeShift, cy - r * 0.14, r * 0.12, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.22 + eyeShift, cy - r * 0.14, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        const axeX = cx + dir * r * 0.82;
        ctx.strokeStyle = '#a89984';
        ctx.lineWidth = Math.max(1.8, gridSize * 0.08);
        ctx.beginPath();
        ctx.moveTo(axeX, cy + r * 0.62);
        ctx.lineTo(axeX, cy - r * 0.65);
        ctx.stroke();
        ctx.fillStyle = atk >= 6 ? '#fabd2f' : '#ebdbb2';
        ctx.beginPath();
        ctx.arc(axeX, cy - r * 0.45, r * 0.36, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.closePath();
        ctx.fill();
    }
    drawMage(ctx, cx, cy, r, gridSize, dir, phase) {
        ctx.fillStyle = '#458588';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.065);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.35);
        ctx.lineTo(cx + r * 0.78, cy + r * 0.72);
        ctx.lineTo(cx - r * 0.78, cy + r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d5c4a1';
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.12, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d2021';
        const eyeShift = dir * r * 0.14;
        ctx.beginPath();
        ctx.arc(cx - r * 0.14 + eyeShift, cy - r * 0.12, r * 0.1, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.18 + eyeShift, cy - r * 0.12, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b16286';
        ctx.beginPath();
        ctx.ellipse(cx, cy - r * 0.42, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.48, cy - r * 0.42);
        ctx.lineTo(cx - dir * r * 0.12, cy - r * 1.12);
        ctx.lineTo(cx + r * 0.48, cy - r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const staffX = cx + dir * r * 0.82;
        ctx.strokeStyle = '#a89984';
        ctx.lineWidth = Math.max(1.8, gridSize * 0.08);
        ctx.beginPath();
        ctx.moveTo(staffX, cy + r * 0.7);
        ctx.lineTo(staffX, cy - r * 0.55);
        ctx.stroke();
        const orbPulse = 1 + Math.sin(phase * 5) * 0.18;
        ctx.fillStyle = '#d3869b';
        ctx.beginPath();
        ctx.arc(staffX, cy - r * 0.65, r * 0.24 * orbPulse, 0, Math.PI * 2);
        ctx.fill();
    }
}
//# sourceMappingURL=PlayerRenderer.js.map