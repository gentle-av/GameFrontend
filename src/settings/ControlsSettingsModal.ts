import {
  CONTROL_ACTIONS,
  ControlActionId,
  KeybindingsMap,
  KeybindingsStore
} from './KeybindingsStore.js';

export class ControlsSettingsModal {
  private store: KeybindingsStore;
  private backdrop: HTMLDivElement;
  private bodyContainer: HTMLDivElement;
  private draft: KeybindingsMap;
  private listeningAction: ControlActionId | null = null;
  private keyListener: (e: KeyboardEvent) => void;

  constructor(store: KeybindingsStore) {
    this.store = store;
    this.draft = this.store.getAll();
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'controls-modal-backdrop hidden';
    this.backdrop.addEventListener('click', (e: MouseEvent) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });
    const card = document.createElement('div');
    card.className = 'controls-modal-card';
    const header = document.createElement('div');
    header.className = 'controls-modal-header';
    const title = document.createElement('h3');
    title.className = 'controls-modal-title';
    title.textContent = 'Настройка управления';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'game-modal-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => this.close());
    header.append(title, closeBtn);
    this.bodyContainer = document.createElement('div');
    this.bodyContainer.className = 'controls-section';
    const footer = document.createElement('div');
    footer.className = 'controls-footer';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'auth-btn';
    resetBtn.textContent = 'По умолчанию';
    resetBtn.addEventListener('click', () => {
      this.listeningAction = null;
      this.draft = this.store.createDefaults();
      this.renderRows();
    });
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'auth-btn';
    saveBtn.textContent = 'Сохранить';
    saveBtn.addEventListener('click', () => {
      void this.store.saveBindings(this.draft).then(() => this.close());
    });
    footer.append(resetBtn, saveBtn);
    card.append(header, this.bodyContainer, footer);
    this.backdrop.appendChild(card);
    document.body.appendChild(this.backdrop);
    this.keyListener = (e: KeyboardEvent) => this.handleCaptureKey(e);
  }

  public open(): void {
    this.draft = this.store.getAll();
    this.listeningAction = null;
    this.renderRows();
    this.backdrop.classList.remove('hidden');
    window.addEventListener('keydown', this.keyListener, true);
  }

  public close(): void {
    this.listeningAction = null;
    window.removeEventListener('keydown', this.keyListener, true);
    this.backdrop.classList.add('hidden');
  }

  private handleCaptureKey(e: KeyboardEvent): void {
    if (!this.listeningAction) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      this.listeningAction = null;
      this.renderRows();
      return;
    }
    this.draft[this.listeningAction] = e.code;
    this.listeningAction = null;
    this.renderRows();
  }

  private renderRows(): void {
    this.bodyContainer.innerHTML = '';
    let lastGroup = '';
    CONTROL_ACTIONS.forEach(meta => {
      if (meta.group !== lastGroup) {
        lastGroup = meta.group;
        const sec = document.createElement('div');
        sec.className = 'controls-section-title';
        sec.textContent = meta.group;
        this.bodyContainer.appendChild(sec);
      }
      const row = document.createElement('div');
      row.className = 'controls-row';
      const label = document.createElement('span');
      label.className = 'controls-action-label';
      label.textContent = meta.label;
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = this.listeningAction === meta.id;
      btn.className = active ? 'controls-key-btn is-listening' : 'controls-key-btn';
      btn.textContent = active
        ? 'Нажмите клавишу...'
        : this.store.formatKeyCode(this.draft[meta.id]);
      btn.addEventListener('click', () => {
        this.listeningAction = active ? null : meta.id;
        this.renderRows();
      });
      row.append(label, btn);
      this.bodyContainer.appendChild(row);
    });
  }
}
