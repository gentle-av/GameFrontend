export class GameModalHost {
    constructor(modalElement, modalTitleElement, stageElement, closeButton, onAfterClose) {
        this.activeGame = null;
        this.modalElement = modalElement;
        this.modalTitleElement = modalTitleElement;
        this.stageElement = stageElement;
        this.closeButton = closeButton;
        this.onAfterClose = onAfterClose;
        this.closeButton.addEventListener('click', () => this.close());
        this.modalElement.addEventListener('click', (event) => {
            if (event.target === this.modalElement) {
                this.close();
            }
        });
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && this.activeGame) {
                this.close();
            }
        });
    }
    getActiveGame() {
        return this.activeGame;
    }
    clearExtraActions() {
        const extraActions = document.getElementById('game-modal-extra-actions');
        if (extraActions) {
            extraActions.innerHTML = '';
        }
    }
    unmountActive() {
        if (this.activeGame) {
            this.activeGame.unmount();
            this.activeGame = null;
        }
        this.clearExtraActions();
    }
    open(module, context) {
        this.unmountActive();
        this.activeGame = module;
        document.body.classList.add('in-game');
        this.modalTitleElement.textContent = module.title.toUpperCase();
        this.stageElement.innerHTML = '';
        this.modalElement.classList.remove('hidden');
        module.mount(this.stageElement, context);
    }
    close() {
        this.unmountActive();
        document.body.classList.remove('in-game');
        this.stageElement.innerHTML = '';
        this.modalElement.classList.add('hidden');
        this.onAfterClose();
    }
}
//# sourceMappingURL=GameModalHost.js.map