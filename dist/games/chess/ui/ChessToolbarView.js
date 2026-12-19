import { CHESS_LEVELS, getChessLevelInfo, MAX_CHESS_LEVEL, TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
export class ChessToolbarView {
    constructor(elements, handlers) {
        this.elements = elements;
        this.elements.levelSelect.addEventListener('change', () => {
            const val = parseInt(this.elements.levelSelect.value, 10);
            if (!Number.isNaN(val)) {
                handlers.onLevelChange(val);
            }
        });
        this.elements.twoPlayersButton.addEventListener('click', () => handlers.onTwoPlayersToggle());
        this.elements.colorButton.addEventListener('click', () => handlers.onColorToggle());
        this.elements.newGameButton.addEventListener('click', () => handlers.onNewGame());
        this.elements.analysisButton.addEventListener('click', () => handlers.onAnalysisToggle());
        this.elements.engineAnalysisButton.addEventListener('click', () => handlers.onEngineAnalysisToggle());
        this.elements.hintButton.addEventListener('click', () => handlers.onHintRequest());
        this.elements.resignButton.addEventListener('click', () => handlers.onResign());
        this.elements.historyButton.addEventListener('click', () => handlers.onHistoryOpen());
        this.elements.navFirstButton.addEventListener('click', () => handlers.onNavFirst());
        this.elements.navPrevButton.addEventListener('click', () => handlers.onNavPrev());
        this.elements.navNextButton.addEventListener('click', () => handlers.onNavNext());
        this.elements.navLastButton.addEventListener('click', () => handlers.onNavLast());
    }
    renderLevels(unlockedLevel, selectedLevel) {
        const select = this.elements.levelSelect;
        select.innerHTML = '';
        const twoPlayersOpt = document.createElement('option');
        twoPlayersOpt.value = TWO_PLAYERS_LEVEL.toString();
        twoPlayersOpt.textContent = '👥 Вдвоём (2 игрока)';
        select.appendChild(twoPlayersOpt);
        CHESS_LEVELS.forEach((info) => {
            const opt = document.createElement('option');
            opt.value = info.level.toString();
            const locked = info.level > unlockedLevel;
            const cleanTitle = info.title.toLowerCase() === 'уровень' ? '' : `${info.title}`;
            const label = `${cleanTitle} (${info.elo})`;
            opt.textContent = locked ? `🔒 ${label}` : label;
            opt.disabled = locked;
            select.appendChild(opt);
        });
        select.value = selectedLevel.toString();
        this.elements.bestLevelElement.textContent = `${unlockedLevel}/${MAX_CHESS_LEVEL}`;
    }
    updateLevelInfo(selectedLevel) {
        const isTwo = selectedLevel === TWO_PLAYERS_LEVEL;
        this.elements.twoPlayersButton.classList.toggle('active', isTwo);
        if (isTwo) {
            this.elements.eloElement.textContent = 'Вдвоём (локально)';
            return;
        }
        const info = getChessLevelInfo(selectedLevel);
        this.elements.eloElement.textContent = `${info.elo} (${info.engineLabel})`;
    }
    updateColor(playerColor, isTwoPlayers = false) {
        const isWhite = playerColor === 'w';
        const text = isTwoPlayers
            ? isWhite
                ? 'Низ: Белые'
                : 'Низ: Чёрные'
            : isWhite
                ? 'Цвет: Белые'
                : 'Цвет: Чёрные';
        const icon = isWhite ? '♔' : '♚';
        const iconEl = this.elements.colorButton.querySelector('.chess-btn-icon');
        const labelEl = this.elements.colorButton.querySelector('.chess-btn-label');
        if (iconEl && labelEl) {
            iconEl.textContent = icon;
            labelEl.textContent = text;
        }
        else {
            this.elements.colorButton.textContent = `${icon} ${text}`;
        }
        this.elements.colorButton.title = isTwoPlayers ? 'Перевернуть доску' : text;
        this.elements.colorButton.setAttribute('aria-label', text);
    }
    updateMoveScore(score, delta) {
        if (delta === null || delta === 0) {
            this.elements.scoreElement.textContent = `${score}`;
            return;
        }
        const sign = delta > 0 ? `+${delta}` : `${delta}`;
        this.elements.scoreElement.textContent = `${score} (${sign})`;
    }
    setStatus(text) {
        this.elements.statusElement.textContent = text;
    }
    getStatus() {
        return this.elements.statusElement.textContent ?? '';
    }
    updateControlsState(state) {
        this.elements.twoPlayersButton.classList.toggle('active', state.isTwoPlayers);
        this.elements.analysisButton.classList.toggle('active', state.isAnalysisMode);
        this.elements.analysisButton.disabled = false;
        this.elements.engineAnalysisButton.classList.toggle('active', state.isEngineAnalysisEnabled);
        this.elements.engineAnalysisButton.disabled = state.isThinking || (!state.hasMoves && !state.isReplayMode && !state.isAnalysisMode);
        this.elements.hintButton.disabled = state.isThinking || state.isFinished || state.isReplayMode;
        this.elements.resignButton.disabled = state.isFinished || state.isReplayMode || state.isAnalysisMode || !state.hasMoves;
        this.elements.navFirstButton.disabled = state.atStart;
        this.elements.navPrevButton.disabled = state.atStart;
        this.elements.navNextButton.disabled = state.atEnd;
        this.elements.navLastButton.disabled = state.atEnd;
    }
}
//# sourceMappingURL=ChessToolbarView.js.map