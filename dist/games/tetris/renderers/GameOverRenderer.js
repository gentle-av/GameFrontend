export class GameOverRenderer {
    render(ctx, width, height, cellSize, score, deathProgress) {
        const appear = Math.min(1, deathProgress / 0.18);
        if (appear <= 0) {
            return;
        }
        const ease = 1 - Math.pow(1 - appear, 3);
        const slam = appear < 0.7 ? 1.18 - (appear / 0.7) * 0.22 : 0.96 + ((appear - 0.7) / 0.3) * 0.04;
        const cx = width / 2;
        const cy = height * 0.44;
        ctx.save();
        ctx.fillStyle = `rgba(12, 13, 14, ${ease * 0.5})`;
        ctx.fillRect(0, 0, width, height);
        ctx.translate(cx, cy);
        ctx.scale(slam, slam);
        ctx.globalAlpha = ease;
        const titleSize = Math.round(cellSize * 1.05);
        ctx.font = `900 ${titleSize}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const title = 'ИГРА ОКОНЧЕНА';
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = cellSize * 0.55;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = cellSize * 0.2;
        ctx.fillStyle = '#1d2021';
        ctx.fillText(title, 0, 0);
        ctx.restore();
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, cellSize * 0.12);
        ctx.strokeStyle = '#1d2021';
        ctx.strokeText(title, 0, 0);
        const textGradient = ctx.createLinearGradient(0, -titleSize * 0.55, 0, titleSize * 0.55);
        textGradient.addColorStop(0, '#fbf1c7');
        textGradient.addColorStop(0.45, '#fb4934');
        textGradient.addColorStop(1, '#9d0006');
        ctx.fillStyle = textGradient;
        ctx.fillText(title, 0, 0);
        const subAppear = Math.min(1, Math.max(0, (deathProgress - 0.08) / 0.2));
        if (subAppear > 0) {
            const subSize = Math.round(cellSize * 0.52);
            ctx.globalAlpha = ease * subAppear;
            ctx.font = `700 ${subSize}px Georgia, "Times New Roman", serif`;
            ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
            ctx.strokeStyle = '#1d2021';
            const subtitle = `БАШНЯ ЗАПОЛНЕНА • СЧЁТ: ${score}`;
            ctx.strokeText(subtitle, 0, titleSize * 1.05);
            ctx.fillStyle = '#d5c4a1';
            ctx.fillText(subtitle, 0, titleSize * 1.05);
        }
        ctx.restore();
    }
}
//# sourceMappingURL=GameOverRenderer.js.map