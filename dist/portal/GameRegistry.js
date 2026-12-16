export class GameRegistry {
    constructor() {
        this.modules = new Map();
    }
    register(module) {
        this.modules.set(module.id, module);
    }
    get(id) {
        return this.modules.get(id);
    }
    getAll() {
        return Array.from(this.modules.values());
    }
}
//# sourceMappingURL=GameRegistry.js.map