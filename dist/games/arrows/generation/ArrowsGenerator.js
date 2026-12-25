import { RayTracer } from '../physics/RayTracer.js';
import { ARROW_PALETTES, ArrowDecorator } from './ArrowDecorator.js';
import { BoardMaskBuilder } from './BoardMaskBuilder.js';
import { PortalPlacer } from './PortalPlacer.js';
import { SnakePartitioner } from './SnakePartitioner.js';
export { ARROW_PALETTES };
export class ArrowsGenerator {
    constructor(rayTracer = new RayTracer()) {
        this.nextId = 1;
        this.maskBuilder = new BoardMaskBuilder();
        this.portalPlacer = new PortalPlacer();
        this.partitioner = new SnakePartitioner();
        this.decorator = new ArrowDecorator();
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
            blockedHitPoint: null,
            slideWaypoints: [],
            slideDistance: 0,
            slideProgress: 0,
            slideTargetCells: []
        }));
        this.decorator.decorate(entities, level);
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