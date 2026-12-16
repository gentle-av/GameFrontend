import { GameModule } from './GameModule.js';

export class GameRegistry {
  private modules: Map<string, GameModule> = new Map();

  public register(module: GameModule): void {
    this.modules.set(module.id, module);
  }

  public get(id: string): GameModule | undefined {
    return this.modules.get(id);
  }

  public getAll(): GameModule[] {
    return Array.from(this.modules.values());
  }
}
