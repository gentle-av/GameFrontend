import { GameRegistry } from './portal/GameRegistry.js';
import { PortalApp } from './portal/PortalApp.js';
import { SnakeModule } from './games/snake/SnakeModule.js';
function bootstrap() {
    const lobby = document.getElementById('portal-lobby');
    const stage = document.getElementById('portal-stage');
    const title = document.getElementById('portal-title');
    const homeBtn = document.getElementById('portal-home-btn');
    if (!lobby || !stage || !title || !homeBtn) {
        return;
    }
    const registry = new GameRegistry();
    registry.register(new SnakeModule());
    const portal = new PortalApp(registry, lobby, stage, title, homeBtn);
    portal.init();
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
}
else {
    bootstrap();
}
//# sourceMappingURL=main.js.map