export class ArtifactRenderer {
    renderIce(ctx, iceTiles, gridSize, phase) {
        if (iceTiles.length === 0) {
            return;
        }
        const pad = gridSize * 0.05;
        const inner = gridSize - pad * 2;
        ctx.save();
        for (const tile of iceTiles) {
            const x = tile.x * gridSize + pad;
            const y = tile.y * gridSize + pad;
            const grad = ctx.createLinearGradient(x, y, x + inner, y + inner);
            grad.addColorStop(0, 'rgba(131, 165, 152, 0.42)');
            grad.addColorStop(0.5, 'rgba(142, 192, 124, 0.28)');
            grad.addColorStop(1, 'rgba(69, 133, 136, 0.46)');
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, inner, inner);
            ctx.strokeStyle = 'rgba(251, 241, 199, 0.35)';
            ctx.lineWidth = Math.max(1, gridSize * 0.045);
            ctx.strokeRect(x, y, inner, inner);
            const glint = 0.25 + Math.sin(phase * 2.4 + tile.x + tile.y) * 0.14;
            ctx.strokeStyle = `rgba(251, 241, 199, ${glint})`;
            ctx.beginPath();
            ctx.moveTo(x + inner * 0.2, y + inner * 0.72);
            ctx.lineTo(x + inner * 0.48, y + inner * 0.22);
            ctx.moveTo(x + inner * 0.56, y + inner * 0.78);
            ctx.lineTo(x + inner * 0.78, y + inner * 0.38);
            ctx.stroke();
        }
        ctx.restore();
    }
    renderPortals(ctx, portals, gridSize, phase) {
        if (portals.length === 0) {
            return;
        }
        const half = gridSize / 2;
        ctx.save();
        for (const portal of portals) {
            const nodes = [portal.entry, portal.exit];
            const pulse = 1 + Math.sin(phase * 3.6 + portal.id) * 0.09;
            for (let i = 0; i < nodes.length; i++) {
                const cx = nodes[i].x * gridSize + half;
                const cy = nodes[i].y * gridSize + half;
                const r = gridSize * 0.4 * pulse;
                const spin = phase * 3.2 * (i === 0 ? 1 : -1);
                ctx.fillStyle = '#141617';
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 0.28;
                ctx.strokeStyle = portal.color;
                ctx.lineWidth = Math.max(2, gridSize * 0.14);
                ctx.beginPath();
                ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1;
                ctx.strokeStyle = portal.color;
                ctx.lineWidth = Math.max(1.6, gridSize * 0.08);
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.85, spin, spin + Math.PI * 1.45);
                ctx.stroke();
                ctx.fillStyle = '#fbf1c7';
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
    renderBurrows(ctx, burrows, gridSize, phase) {
        if (burrows.length === 0) {
            return;
        }
        const half = gridSize / 2;
        ctx.save();
        for (let i = 0; i < burrows.length; i++) {
            const cx = burrows[i].x * gridSize + half;
            const cy = burrows[i].y * gridSize + half;
            const pulse = 1 + Math.sin(phase * 2.5 + i * 1.3) * 0.04;
            const rx = gridSize * 0.44 * pulse;
            const ry = gridSize * 0.36 * pulse;
            ctx.fillStyle = '#504945';
            ctx.beginPath();
            ctx.ellipse(cx, cy + gridSize * 0.04, rx * 1.08, ry * 1.12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7c6f64';
            ctx.lineWidth = Math.max(1.4, gridSize * 0.065);
            ctx.stroke();
            const holeGrad = ctx.createRadialGradient(cx, cy - ry * 0.15, rx * 0.08, cx, cy + ry * 0.05, rx * 0.85);
            holeGrad.addColorStop(0, '#090a0b');
            holeGrad.addColorStop(0.7, '#141617');
            holeGrad.addColorStop(1, '#282828');
            ctx.fillStyle = holeGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy + gridSize * 0.02, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(214, 93, 14, 0.45)';
            ctx.lineWidth = Math.max(1, gridSize * 0.045);
            ctx.beginPath();
            ctx.ellipse(cx, cy + gridSize * 0.02, rx * 0.84, ry * 0.8, 0, 0.15, Math.PI - 0.15);
            ctx.stroke();
        }
        ctx.restore();
    }
    renderArtifact(ctx, artifact, gridSize, phase, now) {
        const remaining = artifact.expiresAt - now;
        if (remaining <= 0) {
            return;
        }
        if (remaining < 2200 && Math.floor(remaining / 160) % 2 === 0) {
            return;
        }
        const half = gridSize / 2;
        const cx = artifact.position.x * gridSize + half;
        const cy = artifact.position.y * gridSize + half;
        const pulse = 1 + Math.sin(phase * 4.2) * 0.07;
        const r = (half - gridSize * 0.12) * pulse;
        ctx.save();
        if (artifact.kind === 'POISON') {
            const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
            grad.addColorStop(0, '#d3869b');
            grad.addColorStop(0.55, '#8f3f71');
            grad.addColorStop(1, '#3c1f36');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#b8bb26';
            ctx.lineWidth = Math.max(1.3, gridSize * 0.06);
            ctx.stroke();
            ctx.fillStyle = '#b8bb26';
            ctx.beginPath();
            ctx.arc(cx - r * 0.28, cy - r * 0.22, r * 0.16, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.24, cy + r * 0.12, r * 0.12, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (artifact.kind === 'SPEED') {
            const aura = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.35);
            aura.addColorStop(0, 'rgba(250, 189, 47, 0.45)');
            aura.addColorStop(1, 'rgba(250, 189, 47, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fabd2f';
            ctx.strokeStyle = '#1d2021';
            ctx.lineWidth = Math.max(1.4, gridSize * 0.06);
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.15, cy - r * 0.92);
            ctx.lineTo(cx - r * 0.48, cy + r * 0.08);
            ctx.lineTo(cx - r * 0.04, cy + r * 0.08);
            ctx.lineTo(cx - r * 0.18, cy + r * 0.92);
            ctx.lineTo(cx + r * 0.48, cy - r * 0.08);
            ctx.lineTo(cx + r * 0.04, cy - r * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        else if (artifact.kind === 'SLOW') {
            const aura = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.35);
            aura.addColorStop(0, 'rgba(131, 165, 152, 0.46)');
            aura.addColorStop(1, 'rgba(131, 165, 152, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#83a598';
            ctx.lineWidth = Math.max(1.8, gridSize * 0.085);
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
                const angle = (Math.PI / 3) * i + phase * 0.5;
                const dx = Math.cos(angle) * r * 0.86;
                const dy = Math.sin(angle) * r * 0.86;
                ctx.beginPath();
                ctx.moveTo(cx - dx, cy - dy);
                ctx.lineTo(cx + dx, cy + dy);
                ctx.stroke();
            }
            ctx.fillStyle = '#fbf1c7';
            ctx.strokeStyle = '#458588';
            ctx.lineWidth = Math.max(1.3, gridSize * 0.06);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        else {
            const aura = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.35);
            aura.addColorStop(0, 'rgba(184, 187, 38, 0.45)');
            aura.addColorStop(1, 'rgba(184, 187, 38, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b8bb26';
            ctx.strokeStyle = '#1d2021';
            ctx.lineWidth = Math.max(1.5, gridSize * 0.065);
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.9);
            ctx.lineTo(cx + r * 0.78, cy - r * 0.5);
            ctx.lineTo(cx + r * 0.58, cy + r * 0.48);
            ctx.lineTo(cx, cy + r * 0.94);
            ctx.lineTo(cx - r * 0.58, cy + r * 0.48);
            ctx.lineTo(cx - r * 0.78, cy - r * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#fbf1c7';
            ctx.lineWidth = Math.max(1.2, gridSize * 0.05);
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.48);
            ctx.lineTo(cx, cy + r * 0.45);
            ctx.moveTo(cx - r * 0.36, cy - r * 0.05);
            ctx.lineTo(cx + r * 0.36, cy - r * 0.05);
            ctx.stroke();
        }
        ctx.restore();
    }
    renderWallWarning(ctx, warning, gridSize, phase) {
        const blink = 0.45 + Math.sin(phase * 14) * 0.4;
        const pad = gridSize * 0.08;
        const inner = gridSize - pad * 2;
        ctx.save();
        ctx.fillStyle = `rgba(254, 128, 25, ${blink * 0.45})`;
        ctx.fillRect(warning.from.x * gridSize + pad, warning.from.y * gridSize + pad, inner, inner);
        ctx.strokeStyle = `rgba(250, 189, 47, ${blink})`;
        ctx.lineWidth = Math.max(1.8, gridSize * 0.08);
        ctx.setLineDash([gridSize * 0.25, gridSize * 0.18]);
        ctx.strokeRect(warning.to.x * gridSize + pad, warning.to.y * gridSize + pad, inner, inner);
        ctx.restore();
    }
    renderPopups(ctx, popups, gridSize, now) {
        if (popups.length === 0) {
            return;
        }
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = Math.max(11, Math.round(gridSize * 0.56));
        ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
        for (const item of popups) {
            const t = Math.min(1, Math.max(0, (now - item.startTime) / item.durationMs));
            const cx = (item.x + 0.5) * gridSize;
            const cy = (item.y + 0.25 - t * 0.95) * gridSize;
            ctx.globalAlpha = 1 - t * t;
            ctx.lineWidth = Math.max(2, gridSize * 0.11);
            ctx.strokeStyle = '#1d2021';
            ctx.strokeText(item.text, cx, cy);
            ctx.fillStyle = item.color;
            ctx.fillText(item.text, cx, cy);
        }
        ctx.restore();
    }
}
//# sourceMappingURL=ArtifactRenderer.js.map