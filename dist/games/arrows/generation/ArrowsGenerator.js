import { DIR_VECTORS, RayTracer } from '../physics/RayTracer.js';
import { BoardMaskBuilder } from './BoardMaskBuilder.js';
import { PortalPlacer } from './PortalPlacer.js';
import { SnakePartitioner } from './SnakePartitioner.js';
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
export class ArrowsGenerator {
    constructor(rayTracer = new RayTracer()) {
        this.nextId = 1;
        this.maskBuilder = new BoardMaskBuilder();
        this.portalPlacer = new PortalPlacer();
        this.partitioner = new SnakePartitioner();
        this.rayTracer = rayTracer;
    }
    generate(gridSize, level) {
        let bestArrows = [];
        let bestPortals = [];
        for (let attempt = 0; attempt < 24; attempt++) {
            const candidate = this.buildSolvableDenseTangle(gridSize, level);
            if (candidate.arrows.length > bestArrows.length) {
                bestArrows = candidate.arrows;
                bestPortals = candidate.portals;
            }
            if (candidate.arrows.length >= Math.floor(gridSize * gridSize * 0.16)) {
                return candidate;
            }
        }
        return { arrows: bestArrows, portals: bestPortals };
    }
    buildSolvableDenseTangle(gridSize, level) {
        const mask = this.maskBuilder.build(gridSize, level);
        const portals = this.portalPlacer.reserve(gridSize, mask, level);
        const blockedForSnakes = new Set();
        portals.forEach(p => {
            blockedForSnakes.add(`${p.entry.x},${p.entry.y}`);
            blockedForSnakes.add(`${p.exit.x},${p.exit.y}`);
        });
        const rawSnakes = this.partitioner.partition(gridSize, mask, level, blockedForSnakes, portals);
        const solvableOrder = this.orientAndSolveSnakes(rawSnakes, gridSize, portals);
        const activePortals = this.portalPlacer.filterUsed(solvableOrder, portals, gridSize);
        const entities = solvableOrder.map(item => ({
            id: this.nextId++,
            cells: item.cells,
            headDir: item.headDir,
            mechanic: 'NORMAL',
            palette: ARROW_PALETTES[0],
            state: 'IDLE',
            escapeDir: item.headDir,
            escapeWaypoints: [],
            escapeDistance: gridSize * 2 + item.cells.length + 2,
            escapeProgress: 0,
            blockedProgress: 0,
            blockedMaxSteps: 0,
            blockedWaypoints: [],
            blockedHitPoint: null
        }));
        this.assignVibrantColors(entities);
        this.applySpecialMechanics(entities, level);
        return { arrows: entities, portals: activePortals };
    }
    orientAndSolveSnakes(rawPaths, gridSize, portals) {
        const remaining = rawPaths.map((cells, idx) => ({ id: idx, cells: [...cells] }));
        const occupied = new Set();
        remaining.forEach(s => s.cells.forEach(c => occupied.add(`${c.x},${c.y}`)));
        const solved = [];
        while (remaining.length > 0) {
            const removableIndices = [];
            for (let i = 0; i < remaining.length; i++) {
                const path = remaining[i].cells;
                const forwardDir = this.vectorToDir(path[0].x - path[1].x, path[0].y - path[1].y);
                if (this.rayTracer.isRayClear(path[0], forwardDir, gridSize, occupied, portals)) {
                    removableIndices.push({ index: i, reversed: false, headDir: forwardDir });
                    continue;
                }
                const last = path.length - 1;
                const backwardDir = this.vectorToDir(path[last].x - path[last - 1].x, path[last].y - path[last - 1].y);
                if (this.rayTracer.isRayClear(path[last], backwardDir, gridSize, occupied, portals)) {
                    removableIndices.push({ index: i, reversed: true, headDir: backwardDir });
                }
            }
            if (removableIndices.length > 0) {
                const pick = removableIndices[Math.floor(Math.random() * removableIndices.length)];
                const item = remaining.splice(pick.index, 1)[0];
                const orientedCells = pick.reversed ? [...item.cells].reverse() : item.cells;
                orientedCells.forEach(c => occupied.delete(`${c.x},${c.y}`));
                solved.push({
                    cells: orientedCells,
                    headDir: pick.headDir
                });
            }
            else {
                const breakIdx = Math.floor(Math.random() * remaining.length);
                const stuck = remaining.splice(breakIdx, 1)[0];
                stuck.cells.forEach(c => occupied.delete(`${c.x},${c.y}`));
            }
        }
        return solved;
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
    vectorToDir(dx, dy) {
        if (dx > 0)
            return 'RIGHT';
        if (dx < 0)
            return 'LEFT';
        if (dy > 0)
            return 'DOWN';
        return 'UP';
    }
}
//# sourceMappingURL=ArrowsGenerator.js.map