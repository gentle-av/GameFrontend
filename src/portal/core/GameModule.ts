import { ChessPvpService } from '../../games/chess/pvp/ChessPvpService.js';
import { KeybindingsStore } from '../../settings/KeybindingsStore.js';
import { GameStatsBundle, ScoreSubmission } from '../../stats/api/StatsApiClient.js';

export interface GameRuntimeContext {
  stats: GameStatsBundle | null;
  keybindings?: KeybindingsStore;
  pvpService?: ChessPvpService;
  currentUserId?: number;
  pendingPvpMatchId?: number | null;
  onGameOver: (result: Omit<ScoreSubmission, 'game_id'>) => Promise<GameStatsBundle | null>;
}

export interface GameModule {
  readonly id: string;
  readonly title: string;
  readonly available: boolean;
  renderIcon(container: HTMLElement): void;
  mount(container: HTMLElement, context?: GameRuntimeContext): void;
  unmount(): void;
}
