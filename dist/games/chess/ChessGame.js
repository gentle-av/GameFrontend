import { ChessRules } from './core/ChessRules.js';
import { ChessEngineClient } from './core/ChessEngineClient.js';
import { CHESS_LEVELS, getChessLevelInfo } from './core/ChessLevels.js';
import { pickRandomChessPalette } from './core/ChessTheme.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
export class ChessGame {
    constructor(ui, initialUnlockedLevel = 1, onMatchFinished) {
        this.playerColor = 'w';
        this.selectedLevel = 1;
        this.unlockedLevel = 1;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.lastMove = null;
        this.animation = null;
        this.pendingPromotion = null;
        this.isThinking = false;
        this.isFinished = false;
        this.isPaused = false;
        this.rafId = null;
        this.abortController = null;
        this.gameGeneration = 0;
        this.ui = ui;
        this.unlockedLevel = Math.min(20, Math.max(1, initialUnlockedLevel));
        this.selectedLevel = this.unlockedLevel;
        this.onMatchFinished = onMatchFinished;
        this.currentPalette = pickRandomChessPalette();
        this.rules = new ChessRules();
        this.renderer = new ChessBoardRenderer(ui.canvas);
        this.engineClient = new ChessEngineClient();
        this.populateLevelSelector();
        this.bindEvents();
    }
    setUnlockedLevel(level) {
        this.unlockedLevel = Math.min(20, Math.max(this.unlockedLevel, level));
        this.ui.bestLevelElement.textContent = `${this.unlockedLevel}/20`;
        this.populateLevelSelector();
    }
    setPaused(paused) {
        this.isPaused = paused;
    }
    destroy() {
        this.gameGeneration += 1;
        this.abortController?.abort();
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }
    startNewMatch() {
        this.gameGeneration += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.currentPalette = pickRandomChessPalette(this.currentPalette.id);
        this.rules.reset();
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.lastMove = null;
        this.animation = null;
        this.pendingPromotion = null;
        this.isThinking = false;
        this.isFinished = false;
        this.ui.promotionOverlay.classList.add('hidden');
        this.updateLevelInfo();
        this.updateColorButton();
        this.startLoop();
        if (this.playerColor === 'b') {
            this.setStatus('Ход бота...');
            void this.triggerEngineMove(this.gameGeneration);
        }
        else {
            this.setStatus('Ваш ход (Белые)');
        }
    }
    populateLevelSelector() {
        const select = this.ui.levelSelect;
        select.innerHTML = '';
        CHESS_LEVELS.forEach(info => {
            const opt = document.createElement('option');
            opt.value = info.level.toString();
            const locked = info.level > this.unlockedLevel;
            opt.textContent = locked
                ? `🔒 Ур. ${info.level}: ${info.title} (${info.elo})`
                : `Ур. ${info.level}: ${info.title} (${info.elo})`;
            opt.disabled = locked;
            select.appendChild(opt);
        });
        if (this.selectedLevel > this.unlockedLevel) {
            this.selectedLevel = this.unlockedLevel;
        }
        select.value = this.selectedLevel.toString();
        this.ui.bestLevelElement.textContent = `${this.unlockedLevel}/20`;
    }
    bindEvents() {
        this.ui.levelSelect.addEventListener('change', () => {
            const val = parseInt(this.ui.levelSelect.value, 10);
            if (!Number.isNaN(val) && val >= 1 && val <= this.unlockedLevel) {
                this.selectedLevel = val;
                this.startNewMatch();
            }
        });
        this.ui.colorButton.addEventListener('click', () => {
            this.playerColor = this.playerColor === 'w' ? 'b' : 'w';
            this.startNewMatch();
        });
        this.ui.newGameButton.addEventListener('click', () => {
            this.startNewMatch();
        });
        this.ui.canvas.addEventListener('pointerdown', (event) => {
            this.handleBoardClick(event.clientX, event.clientY);
        });
        const promoButtons = this.ui.promotionOverlay.querySelectorAll('[data-promo]');
        promoButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const promo = btn.dataset.promo;
                if (promo) {
                    this.completePromotion(promo);
                }
            });
        });
    }
    handleBoardClick(clientX, clientY) {
        if (this.isPaused || this.isFinished || this.isThinking || this.pendingPromotion) {
            return;
        }
        if (this.rules.getTurn() !== this.playerColor) {
            return;
        }
        const flipped = this.playerColor === 'b';
        const sq = this.renderer.getSquareFromClient(clientX, clientY, flipped);
        if (!sq) {
            return;
        }
        if (this.selectedSquare) {
            const matchingMoves = this.legalMovesForSelected.filter(m => m.to.file === sq.file && m.to.rank === sq.rank);
            if (matchingMoves.length > 0) {
                if (matchingMoves.some(m => m.promotion !== undefined)) {
                    this.pendingPromotion = { from: this.selectedSquare, to: sq };
                    this.ui.promotionOverlay.classList.remove('hidden');
                    return;
                }
                this.executePlayerMove(matchingMoves[0]);
                return;
            }
        }
        const piece = this.rules.getPiece(sq.file, sq.rank);
        if (piece && piece.color === this.playerColor) {
            this.selectedSquare = sq;
            this.legalMovesForSelected = this.rules.getLegalMovesForSquare(sq.file, sq.rank);
        }
        else {
            this.selectedSquare = null;
            this.legalMovesForSelected = [];
        }
    }
    completePromotion(promo) {
        if (!this.pendingPromotion) {
            return;
        }
        const { from, to } = this.pendingPromotion;
        this.pendingPromotion = null;
        this.ui.promotionOverlay.classList.add('hidden');
        this.executePlayerMove({ from, to, promotion: promo });
    }
    executePlayerMove(move) {
        const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
        if (!movingPiece || !this.rules.makeMove(move)) {
            return;
        }
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.lastMove = move;
        this.animation = {
            piece: movingPiece,
            from: move.from,
            to: move.to,
            startTime: performance.now(),
            durationMs: 170
        };
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome);
            return;
        }
        this.setStatus('Бот думает...');
        void this.triggerEngineMove(this.gameGeneration);
    }
    async triggerEngineMove(gen) {
        this.isThinking = true;
        const response = await this.engineClient.requestBestMove(this.selectedLevel, this.rules.getUciHistory(), this.abortController?.signal);
        if (gen !== this.gameGeneration) {
            return;
        }
        this.isThinking = false;
        if (!response.ok || !response.move) {
            if (response.error !== 'ABORTED') {
                this.setStatus(`Ошибка: ${response.error ?? 'нет ответа'}`);
            }
            return;
        }
        const fromFile = response.move.charCodeAt(0) - 97;
        const fromRank = response.move.charCodeAt(1) - 49;
        const botPiece = this.rules.getPiece(fromFile, fromRank);
        const applied = this.rules.makeUciMove(response.move);
        if (!applied) {
            this.setStatus(`Некорректный ход движка: ${response.move}`);
            return;
        }
        this.lastMove = applied;
        if (botPiece) {
            this.animation = {
                piece: botPiece,
                from: applied.from,
                to: applied.to,
                startTime: performance.now(),
                durationMs: 190
            };
        }
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome);
            return;
        }
        const checkSuffix = this.rules.isInCheck(this.playerColor) ? ' • ШАХ!' : '';
        this.setStatus(`Ваш ход${checkSuffix}`);
    }
    finishMatch(outcome) {
        this.isFinished = true;
        const info = getChessLevelInfo(this.selectedLevel);
        const movesCount = Math.ceil(this.rules.getUciHistory().length / 2);
        if (outcome.status === 'CHECKMATE') {
            if (outcome.winner === this.playerColor) {
                const nextLevel = Math.min(20, Math.max(this.unlockedLevel, this.selectedLevel + 1));
                const unlockedNew = nextLevel > this.unlockedLevel;
                this.unlockedLevel = nextLevel;
                this.populateLevelSelector();
                const score = info.elo + Math.max(50, 400 - movesCount * 4);
                this.setStatus(unlockedNew
                    ? `Победа! Открыт уровень ${nextLevel}`
                    : `Победа над ур. ${this.selectedLevel}!`);
                this.onMatchFinished?.(score, this.unlockedLevel, movesCount);
            }
            else {
                this.setStatus('Мат. Вы проиграли');
                this.onMatchFinished?.(0, this.unlockedLevel, movesCount);
            }
            return;
        }
        const drawScore = Math.round(info.elo * 0.4);
        this.setStatus(outcome.status === 'STALEMATE' ? 'Ничья (Пат)' : 'Ничья (недостаточно фигур)');
        this.onMatchFinished?.(drawScore, this.unlockedLevel, movesCount);
    }
    updateLevelInfo() {
        const info = getChessLevelInfo(this.selectedLevel);
        this.ui.eloElement.textContent = `${info.elo} (${info.engineLabel})`;
    }
    updateColorButton() {
        this.ui.colorButton.textContent =
            this.playerColor === 'w' ? 'Цвет: Белые ♔' : 'Цвет: Чёрные ♚';
    }
    setStatus(text) {
        this.ui.statusElement.textContent = text;
    }
    startLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
        }
        const tick = (now) => {
            this.renderer.render(this.rules, this.selectedSquare, this.legalMovesForSelected, this.lastMove, this.animation, this.playerColor === 'b', this.currentPalette, now);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }
}
//# sourceMappingURL=ChessGame.js.map