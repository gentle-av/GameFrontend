export class Snake {
    constructor() {
        this.segments = [];
        this.pathHistory = [];
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.growPending = false;
        this.stepCount = 0;
        this.reset();
    }
    reset() {
        this.segments = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        this.rebuildPathHistory();
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.growPending = false;
        this.stepCount = 0;
    }
    rebuildPathHistory() {
        this.pathHistory = this.segments.map(segment => ({ ...segment }));
        const tail = this.segments[this.segments.length - 1];
        const beforeTail = this.segments[this.segments.length - 2] ?? tail;
        this.pathHistory.push({
            x: tail.x + (tail.x - beforeTail.x),
            y: tail.y + (tail.y - beforeTail.y)
        });
    }
    trimToInitialLength() {
        this.segments = this.segments.slice(0, 3);
        this.growPending = false;
        this.trimPathHistory();
    }
    trimPathHistory() {
        const maxNodes = this.segments.length + 3;
        if (this.pathHistory.length > maxNodes) {
            this.pathHistory = this.pathHistory.slice(0, maxNodes);
        }
    }
    setDirection(requested) {
        const isOpposite = (requested === 'UP' && this.direction === 'DOWN') ||
            (requested === 'DOWN' && this.direction === 'UP') ||
            (requested === 'LEFT' && this.direction === 'RIGHT') ||
            (requested === 'RIGHT' && this.direction === 'LEFT');
        if (isOpposite) {
            this.reverse();
            return;
        }
        this.nextDirection = requested;
    }
    reverse() {
        this.segments.reverse();
        if (this.segments.length < 2) {
            return;
        }
        const head = this.segments[0];
        const neck = this.segments[1];
        let newDirection = this.direction;
        if (head.x > neck.x)
            newDirection = 'RIGHT';
        if (head.x < neck.x)
            newDirection = 'LEFT';
        if (head.y > neck.y)
            newDirection = 'DOWN';
        if (head.y < neck.y)
            newDirection = 'UP';
        this.direction = newDirection;
        this.nextDirection = newDirection;
        this.rebuildPathHistory();
    }
    getNextHead() {
        const head = { ...this.segments[0] };
        if (this.nextDirection === 'UP')
            head.y -= 1;
        if (this.nextDirection === 'DOWN')
            head.y += 1;
        if (this.nextDirection === 'LEFT')
            head.x -= 1;
        if (this.nextDirection === 'RIGHT')
            head.x += 1;
        return head;
    }
    move() {
        this.direction = this.nextDirection;
        const head = this.getNextHead();
        this.segments.unshift(head);
        this.pathHistory.unshift({ ...head });
        this.stepCount += 1;
        if (this.growPending) {
            this.growPending = false;
        }
        else {
            this.segments.pop();
        }
        this.trimPathHistory();
    }
    grow() {
        this.growPending = true;
    }
    getHead() {
        return this.segments[0];
    }
    getDirection() {
        return this.direction;
    }
    getStepCount() {
        return this.stepCount;
    }
    getSegments() {
        return this.segments;
    }
    getInterpolatedSegments(progress) {
        const t = Math.min(1, Math.max(0, progress));
        if (this.pathHistory.length < 2) {
            return this.segments.map(segment => ({ ...segment }));
        }
        const currentHead = this.pathHistory[0];
        const prevHead = this.pathHistory[1];
        const animatedHead = {
            x: prevHead.x + (currentHead.x - prevHead.x) * t,
            y: prevHead.y + (currentHead.y - prevHead.y) * t
        };
        const track = [animatedHead, ...this.pathHistory.slice(1)];
        const result = [animatedHead];
        let targetDistance = 1;
        let accumulated = 0;
        for (let i = 0; i < track.length - 1 && result.length < this.segments.length; i++) {
            const start = track[i];
            const end = track[i + 1];
            const segLen = Math.hypot(end.x - start.x, end.y - start.y);
            if (segLen === 0) {
                continue;
            }
            while (accumulated + segLen >= targetDistance && result.length < this.segments.length) {
                const localT = (targetDistance - accumulated) / segLen;
                result.push({
                    x: start.x + (end.x - start.x) * localT,
                    y: start.y + (end.y - start.y) * localT
                });
                targetDistance += 1;
            }
            accumulated += segLen;
        }
        while (result.length < this.segments.length) {
            const last = result[result.length - 1];
            result.push({ ...last });
        }
        return result;
    }
    getLength() {
        return this.segments.length;
    }
    occupies(point) {
        return this.segments.some(segment => segment.x === point.x && segment.y === point.y);
    }
    checkSelfCollision(head) {
        const bodyWithoutTail = this.growPending ? this.segments : this.segments.slice(0, -1);
        return bodyWithoutTail.some(segment => segment.x === head.x && segment.y === head.y);
    }
}
//# sourceMappingURL=Snake.js.map