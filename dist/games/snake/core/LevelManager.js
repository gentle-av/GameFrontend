export class LevelManager {
    constructor() {
        this.level = 1;
        this.maxSnakeLength = 20;
        this.baseSpeedTilesPerSec = 1000 / 300;
        this.speedStepTilesPerSec = 0.25;
        this.maxSpeedTilesPerSec = 1000 / 45;
        this.palettes = [
            { head: '#fe8019', body: '#d65d0e', stripe: '#fabd2f', accent: '#fbf1c7' },
            { head: '#b8bb26', body: '#98971a', stripe: '#8ec07c', accent: '#fabd2f' },
            { head: '#83a598', body: '#458588', stripe: '#8ec07c', accent: '#d3869b' },
            { head: '#d3869b', body: '#b16286', stripe: '#fb4934', accent: '#fabd2f' },
            { head: '#8ec07c', body: '#689d6a', stripe: '#b8bb26', accent: '#fe8019' },
            { head: '#fabd2f', body: '#d79921', stripe: '#fb4934', accent: '#fbf1c7' }
        ];
        this.currentPaletteIndex = 0;
        this.pickRandomPalette();
    }
    reset() {
        this.level = 1;
        this.pickRandomPalette();
    }
    nextLevel() {
        this.level += 1;
        this.pickRandomPalette();
    }
    pickRandomPalette() {
        if (this.palettes.length <= 1) {
            this.currentPaletteIndex = 0;
            return;
        }
        let nextIndex = this.currentPaletteIndex;
        while (nextIndex === this.currentPaletteIndex) {
            nextIndex = Math.floor(Math.random() * this.palettes.length);
        }
        this.currentPaletteIndex = nextIndex;
    }
    getLevel() {
        return this.level;
    }
    getMaxSnakeLength() {
        return this.maxSnakeLength;
    }
    getTickInterval(levelOffset = 0) {
        const effectiveLevel = Math.max(1, this.level + levelOffset);
        const currentSpeed = Math.min(this.maxSpeedTilesPerSec, this.baseSpeedTilesPerSec + (effectiveLevel - 1) * this.speedStepTilesPerSec);
        return 1000 / currentSpeed;
    }
    getPalette() {
        return this.palettes[this.currentPaletteIndex];
    }
}
//# sourceMappingURL=LevelManager.js.map