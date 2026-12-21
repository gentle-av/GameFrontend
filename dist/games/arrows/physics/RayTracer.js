export const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
};
export class RayTracer {
    findPortalDestination(x, y, portals) {
        for (const portal of portals) {
            if (portal.entry.x === x && portal.entry.y === y) {
                return portal.exit;
            }
            if (portal.exit.x === x && portal.exit.y === y) {
                return portal.entry;
            }
        }
        return null;
    }
    isRayClear(origin, dir, gridSize, occupied, portals) {
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        let jumps = 0;
        while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                return false;
            }
            const warped = this.findPortalDestination(cx, cy, portals);
            if (warped) {
                jumps += 1;
                if (jumps > 4) {
                    return false;
                }
                cx = warped.x + vec.x;
                cy = warped.y + vec.y;
                continue;
            }
            cx += vec.x;
            cy += vec.y;
        }
        return true;
    }
    traceLaunchRay(arrow, dir, allArrows, gridSize, portals) {
        const occupied = new Set();
        allArrows.forEach(other => {
            if (other.id !== arrow.id && other.state !== 'ESCAPING') {
                other.cells.forEach(c => occupied.add(`${c.x},${c.y}`));
            }
        });
        const origin = arrow.cells[0];
        const vec = DIR_VECTORS[dir];
        let cx = origin.x + vec.x;
        let cy = origin.y + vec.y;
        let steps = 0;
        let totalSteps = 0;
        let jumps = 0;
        const waypoints = [];
        while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
            if (occupied.has(`${cx},${cy}`)) {
                const stopPoint = { x: cx - vec.x * 0.45, y: cy - vec.y * 0.45 };
                waypoints.push(stopPoint);
                return {
                    clear: false,
                    freeSteps: steps,
                    totalSteps: totalSteps + 0.55,
                    waypoints,
                    hitPoint: stopPoint
                };
            }
            steps += 1;
            totalSteps += 1;
            const warped = this.findPortalDestination(cx, cy, portals);
            if (warped) {
                jumps += 1;
                if (jumps > 4) {
                    const stopPoint = { x: cx, y: cy };
                    waypoints.push(stopPoint);
                    return {
                        clear: false,
                        freeSteps: steps,
                        totalSteps,
                        waypoints,
                        hitPoint: stopPoint
                    };
                }
                waypoints.push({ x: cx, y: cy }, { x: warped.x, y: warped.y });
                cx = warped.x + vec.x;
                cy = warped.y + vec.y;
                continue;
            }
            cx += vec.x;
            cy += vec.y;
        }
        const exitEdge = {
            x: cx + vec.x * (arrow.cells.length + 2),
            y: cy + vec.y * (arrow.cells.length + 2)
        };
        waypoints.push(exitEdge);
        return {
            clear: true,
            freeSteps: steps,
            totalSteps: totalSteps + arrow.cells.length + 2,
            waypoints,
            hitPoint: null
        };
    }
}
//# sourceMappingURL=RayTracer.js.map