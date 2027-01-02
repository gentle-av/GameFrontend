import { getTimeControlPreset } from '../core/ChessTimeControls.js';
export class ChessClockController {
    constructor() {
        this.preset = getTimeControlPreset('unlimited');
        this.whiteMs = 0;
        this.blackMs = 0;
        this.activeSide = null;
        this.lastTickAt = 0;
        this.started = false;
        this.paused = false;
        this.flagged = false;
    }
    configure(presetId) {
        this.preset = getTimeControlPreset(presetId);
        this.reset();
    }
    getPreset() {
        return this.preset;
    }
    isEnabled() {
        return this.preset.category !== 'UNLIMITED';
    }
    reset() {
        this.whiteMs = this.preset.initialMs;
        this.blackMs = this.preset.initialMs;
        this.activeSide = null;
        this.lastTickAt = 0;
        this.started = false;
        this.paused = false;
        this.flagged = false;
    }
    setPaused(paused) {
        if (this.paused === paused) {
            return;
        }
        const now = performance.now();
        if (paused) {
            this.syncElapsed(now);
            this.paused = true;
        }
        else {
            this.paused = false;
            this.lastTickAt = now;
        }
    }
    startSide(side, now = performance.now()) {
        if (!this.isEnabled() || this.flagged) {
            return;
        }
        this.started = true;
        this.activeSide = side;
        this.lastTickAt = now;
    }
    onMoveCommitted(movedSide, nextSide, now = performance.now()) {
        if (!this.isEnabled() || this.flagged) {
            return;
        }
        if (this.started && this.activeSide === movedSide) {
            this.syncElapsed(now);
            if (this.flagged) {
                return;
            }
            if (this.preset.perMoveMs) {
                if (movedSide === 'w') {
                    this.whiteMs = this.preset.perMoveMs;
                }
                else {
                    this.blackMs = this.preset.perMoveMs;
                }
            }
            else if (this.preset.incrementMs > 0) {
                if (movedSide === 'w') {
                    this.whiteMs += this.preset.incrementMs;
                }
                else {
                    this.blackMs += this.preset.incrementMs;
                }
            }
        }
        this.started = true;
        this.activeSide = nextSide;
        this.lastTickAt = now;
    }
    stop() {
        this.activeSide = null;
        this.started = false;
    }
    tick(now = performance.now()) {
        if (!this.isEnabled() || !this.started || this.paused || this.flagged || !this.activeSide) {
            return null;
        }
        this.syncElapsed(now);
        if (this.whiteMs <= 0) {
            this.whiteMs = 0;
            this.flagged = true;
            this.activeSide = null;
            return 'w';
        }
        if (this.blackMs <= 0) {
            this.blackMs = 0;
            this.flagged = true;
            this.activeSide = null;
            return 'b';
        }
        return null;
    }
    getState() {
        return {
            enabled: this.isEnabled(),
            whiteMs: this.whiteMs,
            blackMs: this.blackMs,
            activeSide: this.activeSide,
            isDaily: this.preset.category === 'DAILY'
        };
    }
    syncElapsed(now) {
        if (!this.started || this.paused || !this.activeSide || this.lastTickAt <= 0) {
            return;
        }
        const delta = Math.max(0, now - this.lastTickAt);
        this.lastTickAt = now;
        if (this.activeSide === 'w') {
            this.whiteMs = Math.max(0, this.whiteMs - delta);
        }
        else {
            this.blackMs = Math.max(0, this.blackMs - delta);
        }
    }
}
//# sourceMappingURL=ChessClockController.js.map