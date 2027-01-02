export class ChessRenderLoop {
    constructor(renderer) {
        this.rafId = null;
        this.renderer = renderer;
    }
    start(provider) {
        this.stop();
        const tick = (now) => {
            provider.onTick?.(now);
            this.renderer.render(provider.rules, provider.selection.getSelectedSquare(), provider.selection.getLegalMoves(), provider.getLastMove(), provider.analysis.getCurrentHighlightedQuality(provider.navigator, provider.scorer), provider.animator.getAnimation(), provider.orientation.isFlipped(), provider.getPalette(), provider.analysis.getHintArrows(), provider.navigator.isAnalysisOrReplay(), provider.getGameOverBanner(), now);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }
    stop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }
}
//# sourceMappingURL=ChessRenderLoop.js.map