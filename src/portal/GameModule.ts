export interface GameModule {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly available: boolean;
  renderIcon?(container: HTMLElement): void;
  mount(container: HTMLElement): void;
  unmount(): void;
}
