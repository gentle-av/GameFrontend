import { DIR_VECTORS } from './RayTracer.js';
export class ArrowSegmentAnimator {
    getRenderSegments(arrow) {
        if (arrow.state === 'IDLE') {
            return [arrow.cells.map(c => ({ ...c }))];
        }
        if (arrow.state === 'BLOCKED') {
            const shift = Math.sin(arrow.blockedProgress * Math.PI) * arrow.blockedMaxSteps;
            if (shift <= 0.0001) {
                return [arrow.cells.map(c => ({ ...c }))];
            }
            return this.buildAnimatedSegments(arrow, shift, arrow.blockedWaypoints);
        }
        if (arrow.state === 'SLIDING') {
            return this.buildAnimatedSegments(arrow, arrow.slideProgress, arrow.slideWaypoints);
        }
        return this.buildAnimatedSegments(arrow, arrow.escapeProgress, arrow.escapeWaypoints);
    }
    computeSlideLandingCells(arrow) {
        if (arrow.slideDistance <= 0) {
            return arrow.cells.map(c => ({ ...c }));
        }
        const segments = this.buildAnimatedSegments(arrow, arrow.slideDistance, arrow.slideWaypoints);
        if (segments.length === 0) {
            return arrow.cells.map(c => ({ ...c }));
        }
        const merged = [];
        for (const seg of segments) {
            for (const pt of seg) {
                const rounded = { x: Math.round(pt.x), y: Math.round(pt.y) };
                const prev = merged[merged.length - 1];
                if (!prev || prev.x !== rounded.x || prev.y !== rounded.y) {
                    merged.push(rounded);
                }
            }
        }
        return merged.length === arrow.cells.length ? merged : arrow.cells.map(c => ({ ...c }));
    }
    buildAnimatedSegments(arrow, advanceDist, waypoints) {
        if (waypoints.length <= 1) {
            const vec = DIR_VECTORS[arrow.headDir];
            const head = {
                x: arrow.cells[0].x + vec.x * advanceDist,
                y: arrow.cells[0].y + vec.y * advanceDist
            };
            const sliced = this.extractTailSlice([
                { x: head.x, y: head.y, jumpAfter: false },
                ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
            ], arrow.cells.length - 1);
            return [sliced.map(p => ({ x: p.x, y: p.y }))];
        }
        let remainingMove = advanceDist;
        let prev = arrow.cells[0];
        const headTrail = [];
        let currentHead = { ...prev };
        for (let i = 0; i < waypoints.length; i++) {
            const wp = waypoints[i];
            const isJump = i % 2 === 1;
            if (isJump) {
                headTrail.unshift({ x: wp.x, y: wp.y, jumpAfter: true });
                prev = wp;
                currentHead = { ...wp };
                continue;
            }
            const segLen = Math.hypot(wp.x - prev.x, wp.y - prev.y);
            if (remainingMove <= segLen) {
                const t = segLen > 0 ? remainingMove / segLen : 0;
                currentHead = {
                    x: prev.x + (wp.x - prev.x) * t,
                    y: prev.y + (wp.y - prev.y) * t
                };
                remainingMove = 0;
                break;
            }
            remainingMove -= segLen;
            headTrail.unshift({ x: wp.x, y: wp.y, jumpAfter: false });
            prev = wp;
            currentHead = { ...wp };
        }
        const fullTrack = [
            { x: currentHead.x, y: currentHead.y, jumpAfter: false },
            ...headTrail,
            ...arrow.cells.map(c => ({ x: c.x, y: c.y, jumpAfter: false }))
        ];
        const sliced = this.extractTailSlice(fullTrack, arrow.cells.length - 1);
        return this.splitByPortalJumps(sliced);
    }
    splitByPortalJumps(pts) {
        if (pts.length === 0) {
            return [];
        }
        const segments = [];
        let current = [{ x: pts[0].x, y: pts[0].y }];
        for (let i = 0; i < pts.length - 1; i++) {
            const curr = pts[i];
            const next = pts[i + 1];
            if (curr.jumpAfter) {
                if (current.length >= 2) {
                    segments.push(current);
                }
                current = [{ x: next.x, y: next.y }];
            }
            else {
                current.push({ x: next.x, y: next.y });
            }
        }
        if (current.length >= 2) {
            segments.push(current);
        }
        return segments;
    }
    extractTailSlice(track, targetLen) {
        const result = [{ ...track[0] }];
        let remaining = targetLen;
        for (let i = 0; i < track.length - 1 && remaining > 0.0001; i++) {
            const a = track[i];
            const b = track[i + 1];
            if (a.jumpAfter) {
                result[result.length - 1].jumpAfter = true;
                result.push({ x: b.x, y: b.y, jumpAfter: false });
                continue;
            }
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            if (segLen <= 0.0001) {
                continue;
            }
            if (segLen <= remaining) {
                result.push({ x: b.x, y: b.y, jumpAfter: false });
                remaining -= segLen;
            }
            else {
                const t = remaining / segLen;
                result.push({
                    x: a.x + (b.x - a.x) * t,
                    y: a.y + (b.y - a.y) * t,
                    jumpAfter: false
                });
                remaining = 0;
            }
        }
        return result;
    }
}
//# sourceMappingURL=ArrowSegmentAnimator.js.map