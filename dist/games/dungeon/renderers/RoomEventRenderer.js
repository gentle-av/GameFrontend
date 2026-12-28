export class RoomEventRenderer {
    renderAltar(ctx, altar, gridSize, phase) {
        const cx = altar.x * gridSize + gridSize / 2;
        const cy = altar.y * gridSize + gridSize / 2;
        const r = gridSize * 0.34;
        const color = altar.kind === 'BLOOD' ? '#fb4934' : altar.kind === 'BLINDNESS' ? '#d3869b' : '#fabd2f';
        ctx.save();
        if (!altar.used) {
            const pulse = 1 + Math.sin(phase * 3.4 + altar.id) * 0.12;
            const glow = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.45 * pulse);
            glow.addColorStop(0, altar.kind === 'BLOOD' ? 'rgba(251,73,52,0.38)' : altar.kind === 'BLINDNESS' ? 'rgba(211,134,155,0.38)' : 'rgba(250,189,47,0.38)');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.45 * pulse, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = '#3c3836';
        ctx.strokeStyle = altar.used ? '#665c54' : color;
        ctx.lineWidth = Math.max(1.6, gridSize * 0.07);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.85, cy + r * 0.72);
        ctx.lineTo(cx + r * 0.85, cy + r * 0.72);
        ctx.lineTo(cx + r * 0.62, cy - r * 0.55);
        ctx.lineTo(cx - r * 0.62, cy - r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!altar.used) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.12, r * 0.28, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
    renderRunePuzzle(ctx, puzzle, gridSize, now) {
        const pad = gridSize * 0.16;
        const w = gridSize - pad * 2;
        const elapsed = puzzle.hintStartTime > 0 ? now - puzzle.hintStartTime : -1;
        for (const rune of puzzle.runes) {
            const x = rune.x * gridSize + pad;
            const y = rune.y * gridSize + pad;
            const cx = rune.x * gridSize + gridSize / 2;
            const cy = rune.y * gridSize + gridSize / 2;
            const hintWindowStart = (rune.order - 1) * 450;
            const isFlashingHint = !puzzle.solved &&
                !rune.activated &&
                elapsed >= hintWindowStart &&
                elapsed <= hintWindowStart + 420;
            ctx.save();
            ctx.fillStyle = puzzle.solved || rune.activated
                ? 'rgba(184, 187, 38, 0.28)'
                : isFlashingHint
                    ? 'rgba(131, 165, 152, 0.5)'
                    : 'rgba(69, 133, 136, 0.16)';
            ctx.fillRect(x, y, w, w);
            ctx.strokeStyle = puzzle.solved || rune.activated ? '#b8bb26' : isFlashingHint ? '#fbf1c7' : '#83a598';
            ctx.lineWidth = Math.max(1.4, gridSize * 0.06);
            ctx.strokeRect(x, y, w, w);
            const font = Math.max(10, Math.round(gridSize * 0.34));
            ctx.font = `800 ${font}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = puzzle.solved || rune.activated ? '#b8bb26' : '#83a598';
            ctx.fillText(`${rune.order}`, cx, cy);
            ctx.restore();
        }
    }
    renderArenaTotem(ctx, totem, gridSize, phase) {
        const cx = totem.x * gridSize + gridSize / 2;
        const cy = totem.y * gridSize + gridSize / 2;
        const r = gridSize * 0.35;
        const color = totem.state === 'ACTIVE' ? '#fb4934' : totem.state === 'CLEARED' ? '#b8bb26' : '#fe8019';
        ctx.save();
        ctx.fillStyle = '#282828';
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.8, gridSize * 0.075);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.92);
        ctx.lineTo(cx + r * 0.72, cy);
        ctx.lineTo(cx, cy + r * 0.92);
        ctx.lineTo(cx - r * 0.72, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const pulse = totem.state === 'ACTIVE' ? 1 + Math.sin(phase * 8) * 0.2 : 1;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.25 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    renderCrystal(ctx, crystal, gridSize, phase) {
        if (crystal.broken) {
            return;
        }
        const cx = crystal.x * gridSize + gridSize / 2;
        const cy = crystal.y * gridSize + gridSize / 2;
        const pulse = 1 + Math.sin(phase * 4.2 + crystal.id) * 0.08;
        const r = gridSize * 0.34 * pulse;
        ctx.save();
        const glow = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.4);
        glow.addColorStop(0, 'rgba(142, 192, 124, 0.42)');
        glow.addColorStop(1, 'rgba(142, 192, 124, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8ec07c';
        ctx.strokeStyle = '#fbf1c7';
        ctx.lineWidth = Math.max(1.5, gridSize * 0.06);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.65, cy - r * 0.2);
        ctx.lineTo(cx + r * 0.45, cy + r * 0.85);
        ctx.lineTo(cx - r * 0.45, cy + r * 0.85);
        ctx.lineTo(cx - r * 0.65, cy - r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}
//# sourceMappingURL=RoomEventRenderer.js.map