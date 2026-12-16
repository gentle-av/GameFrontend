export class LevelManager {
    constructor() {
        this.level = 1;
        this.maxSnakeLength = 5;
        this.baseSpeedMs = 240;
        this.speedStepMs = 12;
        this.minSpeedMs = 45;
        this.palettes = [
            { head: '#fb923c', body: '#f97316' },
            { head: '#4ade80', body: '#22c55e' },
            { head: '#38bdf8', body: '#0ea5e9' },
            { head: '#c084fc', body: '#a855f7' },
            { head: '#f472b6', body: '#ec4899' },
            { head: '#facc15', body: '#eab308' }
        ];
    }
    reset() {
        this.level = 1;
    }
    nextLevel() {
        this.level += 1;
    }
    getLevel() {
        return this.level;
    }
    getMaxSnakeLength() {
        return this.maxSnakeLength;
    }
    getTickInterval() {
        const calculated = this.baseSpeedMs - (this.level - 1) * this.speedStepMs;
        return Math.max(this.minSpeedMs, calculated);
    }
    getPalette() {
        const index = (this.level - 1) % this.palettes.length;
        return this.palettes[index];
    }
}
//# sourceMappingURL=LevelManager.js.map