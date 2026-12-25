export class ItemRenderer {
    render(ctx, item, gridSize, phase) {
        const half = gridSize / 2;
        const bob = Math.sin(phase * 3.2 + item.id) * gridSize * 0.05;
        const cx = item.x * gridSize + half;
        const cy = item.y * gridSize + half + bob;
        const radius = gridSize * 0.3;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 10, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, item.y * gridSize + half + gridSize * 0.25, radius * 0.85, radius * 0.85 * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        if (item.kind === 'POTION' || item.kind === 'POISON') {
            const isPoison = item.kind === 'POISON';
            const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.2, 1, cx, cy, radius);
            grad.addColorStop(0, isPoison ? '#b8bb26' : '#fe8019');
            grad.addColorStop(0.55, isPoison ? '#79740e' : '#fb4934');
            grad.addColorStop(1, isPoison ? '#32361a' : '#9d0006');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy + radius * 0.1, radius * 0.86, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = isPoison ? '#504945' : '#d5c4a1';
            ctx.fillRect(cx - radius * 0.25, cy - radius * 0.95, radius * 0.5, radius * 0.35);
            ctx.fillStyle = 'rgba(251, 241, 199, 0.75)';
            ctx.beginPath();
            ctx.arc(cx - radius * 0.28, cy - radius * 0.12, radius * 0.18, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (item.kind === 'FEAST') {
            const aura = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.35);
            aura.addColorStop(0, 'rgba(250, 189, 47, 0.42)');
            aura.addColorStop(1, 'rgba(250, 189, 47, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(2, gridSize * 0.11);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.78, cy + radius * 0.58);
            ctx.lineTo(cx + radius * 0.78, cy - radius * 0.58);
            ctx.stroke();
            ctx.fillStyle = '#d65d0e';
            ctx.strokeStyle = '#1d2021';
            ctx.lineWidth = Math.max(1.2, gridSize * 0.05);
            ctx.beginPath();
            ctx.ellipse(cx, cy, radius * 0.74, radius * 0.48, -0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fabd2f';
            ctx.beginPath();
            ctx.ellipse(cx - radius * 0.12, cy - radius * 0.14, radius * 0.32, radius * 0.16, -0.65, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (item.kind === 'KEY' || item.kind === 'GATE_KEY') {
            ctx.strokeStyle = item.kind === 'KEY' ? '#fabd2f' : '#8ec07c';
            ctx.fillStyle = item.kind === 'KEY' ? '#fe8019' : '#689d6a';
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
        else if (item.kind === 'SWORD' || item.kind === 'CURSED_SWORD') {
            const isCursed = item.kind === 'CURSED_SWORD';
            ctx.strokeStyle = isCursed ? '#fb4934' : '#fbf1c7';
            ctx.lineWidth = Math.max(2, gridSize * 0.1);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.65, cy + radius * 0.65);
            ctx.lineTo(cx + radius * 0.72, cy - radius * 0.72);
            ctx.stroke();
            ctx.strokeStyle = isCursed ? '#b16286' : '#fe8019';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.55, cy + radius * 0.05);
            ctx.lineTo(cx - radius * 0.05, cy + radius * 0.55);
            ctx.stroke();
        }
        else if (item.kind === 'CURSED_SEAL') {
            ctx.strokeStyle = '#d3869b';
            ctx.fillStyle = '#8f3f71';
            ctx.lineWidth = Math.max(2, gridSize * 0.09);
            ctx.beginPath();
            ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#fabd2f';
            ctx.beginPath();
            ctx.moveTo(cx - radius * 0.35, cy - radius * 0.35);
            ctx.lineTo(cx + radius * 0.35, cy + radius * 0.35);
            ctx.moveTo(cx + radius * 0.35, cy - radius * 0.35);
            ctx.lineTo(cx - radius * 0.35, cy + radius * 0.35);
            ctx.stroke();
        }
        else {
            const isCursed = item.kind === 'CURSED_SHIELD';
            ctx.fillStyle = isCursed ? '#504945' : '#83a598';
            ctx.strokeStyle = isCursed ? '#d3869b' : '#fbf1c7';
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
    renderTrap(ctx, trap, gridSize, phase) {
        const pad = gridSize * 0.16;
        const x = trap.x * gridSize + pad;
        const y = trap.y * gridSize + pad;
        const w = gridSize - pad * 2;
        const h = gridSize - pad * 2;
        const cx = trap.x * gridSize + gridSize / 2;
        const cy = trap.y * gridSize + gridSize / 2;
        ctx.save();
        ctx.fillStyle = trap.triggered ? 'rgba(60, 56, 54, 0.55)' : 'rgba(204, 36, 29, 0.25)';
        ctx.fillRect(x, y, w, h);
        const pulse = trap.triggered ? 1 : 0.85 + Math.sin(phase * 4.5 + trap.id) * 0.15;
        ctx.strokeStyle = trap.triggered ? '#665c54' : '#fb4934';
        ctx.lineWidth = Math.max(1.4, gridSize * 0.06);
        ctx.strokeRect(x, y, w, h);
        ctx.beginPath();
        ctx.arc(cx, cy, gridSize * 0.16 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    renderRubble(ctx, rubble, gridSize, playerPower) {
        const pad = gridSize * 0.1;
        const x = rubble.x * gridSize + pad;
        const y = rubble.y * gridSize + pad;
        const w = gridSize - pad * 2;
        const h = gridSize - pad * 2;
        const cx = rubble.x * gridSize + gridSize / 2;
        ctx.save();
        ctx.fillStyle = '#3c3836';
        ctx.beginPath();
        ctx.arc(cx - w * 0.18, y + h * 0.62, w * 0.28, 0, Math.PI * 2);
        ctx.arc(cx + w * 0.2, y + h * 0.64, w * 0.26, 0, Math.PI * 2);
        ctx.arc(cx, y + h * 0.36, w * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(1.2, gridSize * 0.05);
        ctx.stroke();
        ctx.fillStyle = '#665c54';
        ctx.beginPath();
        ctx.arc(cx - w * 0.06, y + h * 0.32, w * 0.16, 0, Math.PI * 2);
        ctx.fill();
        const font = Math.max(9, Math.round(gridSize * 0.26));
        ctx.font = `800 ${font}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#1d2021';
        ctx.lineWidth = Math.max(2, gridSize * 0.07);
        ctx.strokeText(`${rubble.hp}`, cx, y + h * 0.72);
        ctx.fillStyle = playerPower >= rubble.hp ? '#b8bb26' : '#ebdbb2';
        ctx.fillText(`${rubble.hp}`, cx, y + h * 0.72);
        ctx.restore();
    }
    renderGate(ctx, gate, gridSize, hasGateKey) {
        const pad = gridSize * 0.08;
        const x = gate.x * gridSize + pad;
        const y = gate.y * gridSize + pad;
        const w = gridSize - pad * 2;
        const h = gridSize - pad * 2;
        ctx.save();
        ctx.fillStyle = 'rgba(20, 22, 23, 0.55)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = hasGateKey ? '#fabd2f' : '#ebdbb2';
        ctx.lineWidth = Math.max(2.2, gridSize * 0.09);
        ctx.strokeRect(x, y, w, h);
        for (let i = 1; i <= 3; i++) {
            const bx = x + (w * i) / 4;
            ctx.beginPath();
            ctx.moveTo(bx, y);
            ctx.lineTo(bx, y + h);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.5);
        ctx.lineTo(x + w, y + h * 0.5);
        ctx.stroke();
        ctx.fillStyle = hasGateKey ? '#b8bb26' : '#fb4934';
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, gridSize * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    renderCrate(ctx, crate, gridSize, playerPower, phase) {
        const oneHitBreak = playerPower >= crate.hp;
        const damaged = crate.hp < crate.maxHp;
        const pad = gridSize * 0.15;
        const x = crate.x * gridSize + pad;
        const y = crate.y * gridSize + pad;
        const w = gridSize - pad * 2;
        const h = gridSize - pad * 2;
        const cx = crate.x * gridSize + gridSize / 2;
        const cy = crate.y * gridSize + gridSize / 2;
        ctx.save();
        if (oneHitBreak) {
            const pulse = 1 + Math.sin(phase * 3.4 + crate.id) * 0.08;
            const glow = ctx.createRadialGradient(cx, cy, gridSize * 0.1, cx, cy, gridSize * 0.58 * pulse);
            glow.addColorStop(0, 'rgba(250, 189, 47, 0.36)');
            glow.addColorStop(1, 'rgba(250, 189, 47, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(cx, cy, gridSize * 0.58 * pulse, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = 'rgba(8, 10, 10, 0.62)';
        ctx.fillRect(x + gridSize * 0.04, y + gridSize * 0.07, w, h);
        ctx.fillStyle = '#7c5338';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#9c6b47';
        ctx.fillRect(x, y, w, h * 0.34);
        ctx.strokeStyle = '#3c281e';
        ctx.lineWidth = Math.max(1.2, gridSize * 0.05);
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.36);
        ctx.lineTo(x + w, y + h * 0.36);
        ctx.moveTo(x, y + h * 0.68);
        ctx.lineTo(x + w, y + h * 0.68);
        ctx.stroke();
        ctx.strokeStyle = oneHitBreak ? '#fabd2f' : '#a89984';
        ctx.lineWidth = Math.max(1.6, gridSize * 0.075);
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = oneHitBreak ? '#fabd2f' : '#665c54';
        ctx.fillRect(cx - w * 0.14, y + h * 0.26, w * 0.28, h * 0.22);
        const badgeFont = Math.max(9, Math.round(gridSize * 0.28));
        ctx.font = `800 ${badgeFont}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = `${crate.hp}`;
        ctx.lineWidth = Math.max(2, gridSize * 0.08);
        ctx.strokeStyle = '#1d2021';
        ctx.strokeText(label, cx, y + h * 0.72);
        ctx.fillStyle = oneHitBreak ? '#b8bb26' : '#fabd2f';
        ctx.fillText(label, cx, y + h * 0.72);
        if (damaged) {
            const barW = gridSize * 0.74;
            const barH = Math.max(2.5, gridSize * 0.1);
            const bx = cx - barW / 2;
            const by = y - barH * 1.6;
            ctx.fillStyle = '#1d2021';
            ctx.fillRect(bx, by, barW, barH);
            ctx.fillStyle = '#fe8019';
            ctx.fillRect(bx, by, barW * Math.max(0, crate.hp / crate.maxHp), barH);
        }
        ctx.restore();
    }
}
//# sourceMappingURL=ItemRenderer.js.map