export interface HelpEntry {
  section?: string;
  name: string;
  stats: string;
  description: string;
  render?: (ctx: CanvasRenderingContext2D, size: number) => void;
}

export class GameHelpModal {
  private overlay: HTMLElement;
  private onToggle: (isOpen: boolean) => void;

  constructor(
    parent: HTMLElement,
    titleText: string,
    entries: HelpEntry[],
    onToggle: (isOpen: boolean) => void
  ) {
    this.onToggle = onToggle;
    this.overlay = this.buildOverlay(titleText, entries);
    parent.appendChild(this.overlay);
  }

  public open(): void {
    this.overlay.classList.remove('hidden');
    this.onToggle(true);
  }

  public close(): void {
    this.overlay.classList.add('hidden');
    this.onToggle(false);
  }

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  private buildOverlay(titleText: string, entries: HelpEntry[]): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'game-help-overlay hidden';
    overlay.addEventListener('click', (event: MouseEvent) => {
      if (event.target === overlay) {
        this.close();
      }
    });
    const card = document.createElement('div');
    card.className = 'game-help-card';
    const header = document.createElement('div');
    header.className = 'game-help-header';
    const title = document.createElement('h3');
    title.className = 'game-help-title';
    title.textContent = titleText;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'game-help-close';
    closeBtn.textContent = 'В игру';
    closeBtn.addEventListener('click', () => this.close());
    header.append(title, closeBtn);
    const list = document.createElement('div');
    list.className = 'game-help-list';
    entries.forEach(entry => {
      if (entry.section) {
        const sec = document.createElement('div');
        sec.className = 'game-help-section';
        sec.textContent = entry.section;
        list.appendChild(sec);
      }
      list.appendChild(this.createEntryCard(entry));
    });
    card.append(header, list);
    overlay.appendChild(card);
    return overlay;
  }

  private createEntryCard(entry: HelpEntry): HTMLElement {
    const item = document.createElement('div');
    item.className = 'game-help-item';
    if (entry.render) {
      const canvas = document.createElement('canvas');
      canvas.className = 'game-help-icon';
      const dpr = window.devicePixelRatio || 1;
      const size = Math.round(44 * dpr);
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        entry.render(ctx, size);
      }
      item.appendChild(canvas);
    }
    const info = document.createElement('div');
    info.className = 'game-help-info';
    const name = document.createElement('strong');
    name.className = 'game-help-name';
    name.textContent = entry.name;
    const stats = document.createElement('span');
    stats.className = 'game-help-stats';
    stats.textContent = entry.stats;
    const desc = document.createElement('span');
    desc.className = 'game-help-desc';
    desc.textContent = entry.description;
    info.append(name, stats, desc);
    item.appendChild(info);
    return item;
  }
}
