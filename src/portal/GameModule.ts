export interface GameModule {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly available: boolean;
  mount(container: HTMLElement): void;
  unmount(): void;
}
