import { PortalMusicPlayer } from '../../core/audio/PortalMusicPlayer.js';
export class BaseGameModule {
    constructor() {
        this.available = true;
        this.music = null;
    }
    unmount() {
        if (this.music) {
            this.music.destroy();
            this.music = null;
        }
    }
    createMusicPlayer() {
        return new PortalMusicPlayer({
            storageKey: 'dungeon_muted',
            musicDir: './media/levels',
            tracksEndpoint: '/api/dungeon/tracks',
            fallbackPrefix: 'level'
        });
    }
}
//# sourceMappingURL=BaseGameModule.js.map