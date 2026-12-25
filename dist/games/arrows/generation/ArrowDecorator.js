import { DIR_VECTORS } from '../physics/RayTracer.js';
export const ARROW_PALETTES = [
    { id: 'orange', main: '#fe8019', light: '#fabd2f', dark: '#d65d0e' },
    { id: 'lime', main: '#b8bb26', light: '#ebdbb2', dark: '#79740e' },
    { id: 'blue', main: '#83a598', light: '#fbf1c7', dark: '#458588' },
    { id: 'purple', main: '#d3869b', light: '#fbf1c7', dark: '#b16286' },
    { id: 'aqua', main: '#8ec07c', light: '#fbf1c7', dark: '#689d6a' },
    { id: 'yellow', main: '#fabd2f', light: '#fbf1c7', dark: '#d79921' },
    { id: 'red', main: '#fb4934', light: '#fe8019', dark: '#cc241d' }
];
const ALL_DIRS = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
export class ArrowDecorator {
    decorate(arrows, level) {
        this.assignVibrantColors(arrows);
        this.applySpecialMechanics(arrows, level);
    }
    assignVibrantColors(arrows) {
        const cellOwner = new Map();
        arrows.forEach(arrow => {
            arrow.cells.forEach(c => cellOwner.set(`${c.x},${c.y}`, arrow));
        });
        arrows.forEach((arrow, index) => {
            const neighborColors = new Set();
            arrow.cells.forEach(c => {
                ALL_DIRS.forEach(dir => {
                    const vec = DIR_VECTORS[dir];
                    const adj = cellOwner.get(`${c.x + vec.x},${c.y + vec.y}`);
                    if (adj && adj.id !== arrow.id) {
                        neighborColors.add(adj.palette.id);
                    }
                });
            });
            const available = ARROW_PALETTES.filter(p => !neighborColors.has(p.id));
            const pool = available.length > 0 ? available : ARROW_PALETTES;
            arrow.palette = pool[(index + Math.floor(Math.random() * pool.length)) % pool.length];
        });
    }
    applySpecialMechanics(arrows, level) {
        if (arrows.length < 8) {
            return;
        }
        const usedIndices = new Set();
        if (level >= 2) {
            const maxByArrows = Math.floor(arrows.length / 4);
            const pairCount = Math.min(4, maxByArrows, 1 + Math.floor((level - 2) / 2));
            const lockPalettes = [
                ARROW_PALETTES[5],
                ARROW_PALETTES[3],
                ARROW_PALETTES[4],
                ARROW_PALETTES[0]
            ];
            for (let p = 0; p < pairCount; p++) {
                let keyIdx = -1;
                for (let t = 0; t < 25; t++) {
                    const cand = Math.floor(Math.random() * Math.max(1, Math.floor(arrows.length * 0.45)));
                    if (!usedIndices.has(cand)) {
                        keyIdx = cand;
                        break;
                    }
                }
                if (keyIdx === -1) {
                    continue;
                }
                let lockIdx = -1;
                const minLock = keyIdx + 3;
                for (let t = 0; t < 25; t++) {
                    const cand = minLock + Math.floor(Math.random() * Math.max(1, arrows.length - minLock));
                    if (cand < arrows.length && !usedIndices.has(cand)) {
                        lockIdx = cand;
                        break;
                    }
                }
                if (lockIdx === -1) {
                    continue;
                }
                usedIndices.add(keyIdx);
                usedIndices.add(lockIdx);
                const keyArrow = arrows[keyIdx];
                const lockArrow = arrows[lockIdx];
                const lockPalette = lockPalettes[p % lockPalettes.length];
                keyArrow.mechanic = 'KEY';
                keyArrow.palette = lockPalette;
                keyArrow.keyColorId = lockPalette.id;
                lockArrow.mechanic = 'LOCKED';
                lockArrow.palette = lockPalette;
                lockArrow.keyColorId = lockPalette.id;
            }
        }
        if (level >= 3) {
            const iceCount = Math.min(4, 1 + Math.floor((level - 3) / 2));
            const icePalette = {
                id: 'ice_cyan',
                main: '#83a598',
                light: '#fbf1c7',
                dark: '#458588'
            };
            const iceCandidates = [];
            for (let i = 2; i < arrows.length; i++) {
                if (!usedIndices.has(i) && arrows[i].cells.length <= 6) {
                    iceCandidates.push(i);
                }
            }
            for (let k = 0; k < iceCount && iceCandidates.length > 0; k++) {
                const pickPos = Math.floor(Math.random() * iceCandidates.length);
                const idx = iceCandidates.splice(pickPos, 1)[0];
                usedIndices.add(idx);
                arrows[idx].mechanic = 'ICE';
                arrows[idx].palette = icePalette;
            }
        }
        const bonusCount = level >= 5 ? 2 : 1;
        const deepStart = Math.max(2, Math.floor(arrows.length * 0.65));
        const deepCandidates = [];
        for (let i = arrows.length - 1; i >= deepStart; i--) {
            if (!usedIndices.has(i)) {
                deepCandidates.push(i);
            }
        }
        const bonusPalette = {
            id: 'bonus_gold',
            main: '#fabd2f',
            light: '#fbf1c7',
            dark: '#fe8019'
        };
        for (let b = 0; b < bonusCount && deepCandidates.length > 0; b++) {
            const pickPos = Math.floor(Math.random() * Math.min(deepCandidates.length, 4));
            const idx = deepCandidates.splice(pickPos, 1)[0];
            usedIndices.add(idx);
            arrows[idx].mechanic = 'BONUS';
            arrows[idx].palette = bonusPalette;
        }
    }
}
//# sourceMappingURL=ArrowDecorator.js.map