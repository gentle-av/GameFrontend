export class ScrollbarAutoHide {
    constructor() {
        this.timers = new WeakMap();
    }
    bind() {
        window.addEventListener('scroll', (event) => {
            const target = event.target === document
                ? document.documentElement
                : event.target;
            if (!target || !target.classList) {
                return;
            }
            target.classList.add('is-scrolling');
            const existing = this.timers.get(target);
            if (existing !== undefined) {
                window.clearTimeout(existing);
            }
            const timerId = window.setTimeout(() => {
                target.classList.remove('is-scrolling');
                this.timers.delete(target);
            }, 700);
            this.timers.set(target, timerId);
        }, { capture: true });
    }
}
//# sourceMappingURL=ScrollbarAutoHide.js.map