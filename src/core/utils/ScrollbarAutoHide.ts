export class ScrollbarAutoHide {
  private timers: WeakMap<HTMLElement, number> = new WeakMap();
  private abortController: AbortController = new AbortController();

  public bind(): void {
    window.addEventListener(
      'scroll',
      (event: Event) => {
        const target =
          event.target === document
            ? document.documentElement
            : (event.target as HTMLElement | null);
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
      },
      { capture: true, signal: this.abortController.signal }
    );
  }

  public destroy(): void {
    this.abortController.abort();
  }
}
