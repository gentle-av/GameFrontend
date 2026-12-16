export class LevelManager {
    constructor() {
        this.level = 1;
        this.maxSnakeLength = 10;
        this.baseSpeedMs = 240;
        this.speedStepMs = 50;
        this.minSpeedMs = 45;
        this.palettes = [
            { head: '#fe8019', body: '#d65d0e' },
            { head: '#b8bb26', body: '#98971a' },
            { head: '#83a598', body: '#458588' },
            { head: '#d3869b', body: '#b16286' },
            { head: '#8ec07c', body: '#689d6a' },
            { head: '#fabd2f', body: '#d79921' }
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