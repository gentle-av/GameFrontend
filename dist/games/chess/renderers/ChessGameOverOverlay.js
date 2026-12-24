export class ChessGameOverOverlay {
    render(ctx, size, banner, now) {
        if (!banner) {
            return;
        }
        const elapsed = Math.max(0, now - banner.startTime);
        const appear = Math.min(1, elapsed / 260);
        if (appear <= 0) {
            return;
        }
        const ease = 1 - Math.pow(1 - appear, 3);
        const slam = appear < 0.7 ? 1.15 - (appear / 0.7) * 0.19 : 0.96 + ((appear - 0.7) / 0.3) * 0.04;
        const cx = size / 2;
        const cy = size * 0.46;
        ctx.save();
        ctx.fillStyle = `rgba(12, 13, 14, ${ease * 0.46})`;
        ctx.fillRect(0, 0, size, size);
        ctx.translate(cx, cy);
        ctx.scale(slam, slam);
        ctx.globalAlpha = ease;
        const titleSize = Math.round(size * 0.072);
        ctx.font = `900 ${titleSize}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2.5, titleSize * 0.12);
        ctx.strokeStyle = '#1d2021';
        ctx.strokeText(banner.title, 0, 0);
        const grad = ctx.createLinearGradient(0, -titleSize * 0.55, 0, titleSize * 0.55);
        if (banner.tone === 'WIN') {
            grad.addColorStop(0, '#fbf1c7');
            grad.addColorStop(0.5, '#b8bb26');
            grad.addColorStop(1, '#79740e');
        }
        else if (banner.tone === 'LOSS') {
            grad.addColorStop(0, '#fbf1c7');
            grad.addColorStop(0.45, '#fb4934');
            grad.addColorStop(1, '#9d0006');
        }
        else {
            grad.addColorStop(0, '#fbf1c7');
            grad.addColorStop(0.5, '#fabd2f');
            grad.addColorStop(1, '#d79921');
        }
        ctx.fillStyle = grad;
        ctx.fillText(banner.title, 0, 0);
        if (banner.subtitle) {
            const subAppear = Math.min(1, Math.max(0, (elapsed - 120) / 240));
            if (subAppear > 0) {
                const subSize = Math.round(titleSize * 0.42);
                ctx.globalAlpha = ease * subAppear;
                ctx.font = `700 ${subSize}px Georgia, "Times New Roman", serif`;
                ctx.lineWidth = Math.max(2, subSize * 0.14);
                ctx.strokeStyle = '#1d2021';
                ctx.strokeText(banner.subtitle, 0, titleSize * 0.96);
                ctx.fillStyle = '#ebdbb2';
                ctx.fillText(banner.subtitle, 0, titleSize * 0.96);
            }
        }
        ctx.restore();
    }
}
//# sourceMappingURL=ChessGameOverOverlay.js.map