import { ApiClient } from '../core/http/ApiClient.js';

export type ControlActionId =
  | 'global.left'
  | 'global.down'
  | 'global.up'
  | 'global.right'
  | 'tetris.rotateCw'
  | 'tetris.rotateCcw'
  | 'tetris.hardDrop'
  | 'tetris.hold'
  | 'tetris.pause'
  | 'tetris.restart'
  | 'dungeon.wait'
  | 'dungeon.zoomIn'
  | 'dungeon.zoomOut'
  | 'dungeon.zoomReset';

export interface ControlActionMeta {
  id: ControlActionId;
  group: string;
  label: string;
  defaultCode: string;
}

export const CONTROL_ACTIONS: ControlActionMeta[] = [
  { id: 'global.left', group: 'Общее движение и навигация', label: 'Влево', defaultCode: 'KeyH' },
  { id: 'global.down', group: 'Общее движение и навигация', label: 'Вниз / Мягкий спуск', defaultCode: 'KeyJ' },
  { id: 'global.up', group: 'Общее движение и навигация', label: 'Вверх', defaultCode: 'KeyK' },
  { id: 'global.right', group: 'Общее движение и навигация', label: 'Вправо', defaultCode: 'KeyL' },
  { id: 'tetris.rotateCw', group: 'Тетрис', label: 'Поворот по часовой', defaultCode: 'Space' },
  { id: 'tetris.rotateCcw', group: 'Тетрис', label: 'Поворот против часовой', defaultCode: 'KeyU' },
  { id: 'tetris.hardDrop', group: 'Тетрис', label: 'Мгновенный сброс', defaultCode: 'Enter' },
  { id: 'tetris.hold', group: 'Тетрис', label: 'Карман (Hold)', defaultCode: 'KeyC' },
  { id: 'tetris.pause', group: 'Тетрис', label: 'Пауза', defaultCode: 'KeyP' },
  { id: 'tetris.restart', group: 'Тетрис', label: 'Новая игра', defaultCode: 'KeyR' },
  { id: 'dungeon.wait', group: 'Подземелье', label: 'Пропустить ход', defaultCode: 'Space' },
  { id: 'dungeon.zoomIn', group: 'Подземелье', label: 'Приблизить камеру', defaultCode: 'Equal' },
  { id: 'dungeon.zoomOut', group: 'Подземелье', label: 'Отдалить камеру', defaultCode: 'Minus' },
  { id: 'dungeon.zoomReset', group: 'Подземелье', label: 'Сброс масштаба', defaultCode: 'Digit0' }
];
export type KeybindingsMap = Record<ControlActionId, string>;

export class KeybindingsStore {
  private api: ApiClient;
  private bindings: KeybindingsMap;
  private listeners: Set<(bindings: KeybindingsMap) => void> = new Set();

  constructor(api: ApiClient) {
    this.api = api;
    this.bindings = this.createDefaults();
  }

  public createDefaults(): KeybindingsMap {
    const map = {} as KeybindingsMap;
    CONTROL_ACTIONS.forEach(item => {
      map[item.id] = item.defaultCode;
    });
    return map;
  }

  public getCode(action: ControlActionId): string {
    return this.bindings[action];
  }

  public getLabel(action: ControlActionId): string {
    return this.formatKeyCode(this.bindings[action]);
  }

  public getAll(): KeybindingsMap {
    return { ...this.bindings };
  }

  public subscribe(listener: (bindings: KeybindingsMap) => void): () => void {
    this.listeners.add(listener);
    listener(this.getAll());
    return () => this.listeners.delete(listener);
  }

  public async loadForUser(): Promise<void> {
    const res = await this.api.get<{ bindings?: Partial<KeybindingsMap> }>(
      '/api/settings/controls',
      true
    );
    const next = this.createDefaults();
    if (res.ok && res.data?.bindings) {
      CONTROL_ACTIONS.forEach(item => {
        const saved = res.data?.bindings?.[item.id];
        if (typeof saved === 'string' && saved.length > 0) {
          next[item.id] = saved;
        }
      });
    }
    this.bindings = next;
    this.notify();
  }

  public resetToDefaultsLocal(): void {
    this.bindings = this.createDefaults();
    this.notify();
  }

  public async saveBindings(next: KeybindingsMap): Promise<boolean> {
    this.bindings = { ...next };
    this.notify();
    const res = await this.api.post('/api/settings/controls', { bindings: this.bindings }, true);
    return res.ok;
  }

  public formatKeyCode(code: string): string {
    if (code.startsWith('Key')) {
      return code.slice(3);
    }
    if (code.startsWith('Digit')) {
      return code.slice(5);
    }
    if (code.startsWith('Numpad')) {
      return `Num ${code.slice(6)}`;
    }
    const labels: Record<string, string> = {
      Space: 'Пробел',
      Enter: 'Enter',
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      ShiftLeft: 'L-Shift',
      ShiftRight: 'R-Shift',
      ControlLeft: 'L-Ctrl',
      ControlRight: 'R-Ctrl',
      AltLeft: 'L-Alt',
      AltRight: 'R-Alt',
      Equal: '+',
      Minus: '-',
      Period: '.'
    };
    return labels[code] ?? code;
  }

  private notify(): void {
    const snapshot = this.getAll();
    this.listeners.forEach(fn => fn(snapshot));
  }
}
