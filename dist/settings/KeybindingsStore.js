export const CONTROL_ACTIONS = [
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
export class KeybindingsStore {
    constructor(api) {
        this.listeners = new Set();
        this.api = api;
        this.bindings = this.createDefaults();
    }
    createDefaults() {
        const map = {};
        CONTROL_ACTIONS.forEach(item => {
            map[item.id] = item.defaultCode;
        });
        return map;
    }
    getCode(action) {
        return this.bindings[action];
    }
    getLabel(action) {
        return this.formatKeyCode(this.bindings[action]);
    }
    getAll() {
        return { ...this.bindings };
    }
    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.getAll());
        return () => this.listeners.delete(listener);
    }
    async loadForUser() {
        const res = await this.api.get('/api/settings/controls', true);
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
    resetToDefaultsLocal() {
        this.bindings = this.createDefaults();
        this.notify();
    }
    async saveBindings(next) {
        this.bindings = { ...next };
        this.notify();
        const res = await this.api.post('/api/settings/controls', { bindings: this.bindings }, true);
        return res.ok;
    }
    formatKeyCode(code) {
        if (code.startsWith('Key')) {
            return code.slice(3);
        }
        if (code.startsWith('Digit')) {
            return code.slice(5);
        }
        if (code.startsWith('Numpad')) {
            return `Num ${code.slice(6)}`;
        }
        const labels = {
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
    notify() {
        const snapshot = this.getAll();
        this.listeners.forEach(fn => fn(snapshot));
    }
}
//# sourceMappingURL=KeybindingsStore.js.map