export class ChessBoardOrientation {
    constructor(onChanged) {
        this.orientation = 'w';
        this.flipTimerId = null;
        this.onChanged = onChanged;
    }
    getOrientation() {
        return this.orientation;
    }
    isFlipped() {
        return this.orientation === 'b';
    }
    setOrientation(color) {
        this.cancelScheduledFlip();
        if (this.orientation !== color) {
            this.orientation = color;
            this.onChanged(this.orientation);
        }
    }
    toggle() {
        this.setOrientation(this.orientation === 'w' ? 'b' : 'w');
        return this.orientation;
    }
    scheduleFlipTo(targetColor, delayMs = 220) {
        this.cancelScheduledFlip();
        if (this.orientation === targetColor) {
            return;
        }
        this.flipTimerId = window.setTimeout(() => {
            this.flipTimerId = null;
            if (this.orientation !== targetColor) {
                this.orientation = targetColor;
                this.onChanged(this.orientation);
            }
        }, delayMs);
    }
    cancelScheduledFlip() {
        if (this.flipTimerId !== null) {
            window.clearTimeout(this.flipTimerId);
            this.flipTimerId = null;
        }
    }
}
//# sourceMappingURL=ChessBoardOrientation.js.map