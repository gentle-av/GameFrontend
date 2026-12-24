import { PortalMusicPlayer } from '../../core/audio/PortalMusicPlayer.js';
import { GameModule, GameRuntimeContext } from './GameModule.js';

export abstract class BaseGameModule implements GameModule {
  public abstract readonly id: string;
  public abstract readonly title: string;
  public readonly available: boolean = true;
  protected music: PortalMusicPlayer | null = null;
  public abstract renderIcon(container: HTMLElement): void;
  public abstract mount(container: HTMLElement, context?: GameRuntimeContext): void;

  public unmount(): void {
    if (this.music) {
      this.music.destroy();
      this.music = null;
    }
  }

  protected createMusicPlayer(): PortalMusicPlayer {
    return new PortalMusicPlayer({
      storageKey: 'dungeon_muted',
      musicDir: './media/levels',
      tracksEndpoint: '/api/dungeon/tracks',
      fallbackPrefix: 'level'
    });
  }
}
