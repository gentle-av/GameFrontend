export class Snake {
    constructor() {
        this.segments = [];
        this.previousSegments = [];
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.growPending = false;
        this.reset();
    }
    reset() {
        this.segments = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        this.previousSegments = this.segments.map(segment => ({ ...segment }));
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.growPending = false;
    }
    trimToInitialLength() {
        this.segments = this.segments.slice(0, 3);
        this.previousSegments = this.previousSegments.slice(0, 3);
        this.growPending = false;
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
        this.previousSegments = this.segments.map(segment => ({ ...segment }));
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
        this.previousSegments = this.segments.map(segment => ({ ...segment }));
        this.direction = this.nextDirection;
        const head = this.getNextHead();
        this.segments.unshift(head);
        if (this.growPending) {
            this.growPending = false;
            const tail = this.previousSegments[this.previousSegments.length - 1];
            this.previousSegments.push({ ...tail });
        }
        else {
            this.segments.pop();
        }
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
    getSegments() {
        return this.segments;
    }
    getInterpolatedSegments(progress) {
        const t = Math.min(1, Math.max(0, progress));
        return this.segments.map((current, index) => {
            const prev = this.previousSegments[index] ?? current;
            return {
                x: prev.x + (current.x - prev.x) * t,
                y: prev.y + (current.y - prev.y) * t
            };
        });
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
//# sourceMappingURL=Canvas.js.map