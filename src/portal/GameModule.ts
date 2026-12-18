import { GameStatsBundle, ScoreSubmission } from '../stats/StatsService.js';

export interface GameRuntimeContext {
  stats: GameStatsBundle | null;
  onGameOver: (result: Omit<ScoreSubmission, 'game_id'>) => Promise<GameStatsBundle | null>;
}

export interface GameModule {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly available: boolean;
  renderIcon?(container: HTMLElement): void;
  mount(container: HTMLElement, context?: GameRuntimeContext): void;
  unmount(): void;
}
