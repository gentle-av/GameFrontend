export function createMusicMuteButton(player) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'game-modal-action-btn';
    const sync = () => {
        const muted = player.isMuted();
        btn.textContent = muted ? '🔇' : '🔊';
        btn.title = muted ? 'Включить музыку' : 'Выключить музыку';
        btn.setAttribute('aria-label', btn.title);
        btn.classList.toggle('active', !muted);
    };
    sync();
    btn.addEventListener('click', () => {
        player.init();
        player.toggleMute();
        sync();
    });
    return btn;
}
//# sourceMappingURL=MusicMuteButton.js.map