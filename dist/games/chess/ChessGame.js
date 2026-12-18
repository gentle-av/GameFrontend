import { ChessRules } from './core/ChessRules.js';
import { ChessEngineClient } from './core/ChessEngineClient.js';
import { CHESS_LEVELS, getChessLevelInfo } from './core/ChessLevels.js';
import { pickRandomChessPalette } from './core/ChessTheme.js';
import { MoveTree } from './core/MoveTree.js';
import { ChessInputController } from './input/ChessInputController.js';
import { ChessBoardRenderer } from './renderers/ChessBoardRenderer.js';
import { ChessHistoryModal } from './ui/ChessHistoryModal.js';
import { MoveNotationRenderer } from './ui/MoveNotationRenderer.js';
export class ChessGame {
    constructor(ui, initialUnlockedLevel = 1, onMatchFinished) {
        this.playerColor = 'w';
        this.selectedLevel = 1;
        this.unlockedLevel = 1;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.lastMove = null;
        this.animation = null;
        this.jumpFlashStart = 0;
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.isAnalysisMode = false;
        this.isReplayMode = false;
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
        this.moveTree = new MoveTree();
        this.notationRenderer = new MoveNotationRenderer(ui.movesListElement, nodeId => this.navigateToNode(nodeId));
        this.historyModal = new ChessHistoryModal(ui.historyOverlay, ui.historyListElement, ui.historyCloseButton, this.engineClient, item => this.loadReplayGame(item));
        this.inputController = new ChessInputController(ui.canvas, ui.promotionOverlay, {
            onBoardPointerDown: (x, y) => this.handleBoardClick(x, y),
            onPromotionSelect: promo => this.completePromotion(promo),
            onStepBackward: () => this.stepBackward(),
            onStepForward: () => this.stepForward(),
            canHandleKeyboard: () => !this.isPaused && !this.historyModal.isOpen()
        });
        this.populateLevelSelector();
        this.bindToolbarEvents();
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
        this.inputController.destroy();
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
        this.moveTree.reset();
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.lastMove = null;
        this.animation = null;
        this.jumpFlashStart = 0;
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.isAnalysisMode = false;
        this.isReplayMode = false;
        this.isThinking = false;
        this.isFinished = false;
        this.ui.promotionOverlay.classList.add('hidden');
        this.historyModal.close();
        this.updateLevelInfo();
        this.updateColorButton();
        this.updateModeControls();
        this.renderMoveList();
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
    bindToolbarEvents() {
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
        this.ui.analysisButton.addEventListener('click', () => {
            this.toggleAnalysisMode();
        });
        this.ui.hintButton.addEventListener('click', () => {
            void this.requestHintMove();
        });
        this.ui.historyButton.addEventListener('click', () => {
            void this.historyModal.open();
        });
        this.ui.navFirstButton.addEventListener('click', () => this.navigateToNode('root'));
        this.ui.navPrevButton.addEventListener('click', () => this.stepBackward());
        this.ui.navNextButton.addEventListener('click', () => this.stepForward());
        this.ui.navLastButton.addEventListener('click', () => {
            this.navigateToNode(this.moveTree.getEndOfActiveLine().id);
        });
    }
    toggleAnalysisMode() {
        if (this.isReplayMode) {
            return;
        }
        this.gameGeneration += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.isThinking = false;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.animation = null;
        this.ui.promotionOverlay.classList.add('hidden');
        if (!this.isAnalysisMode) {
            this.isAnalysisMode = true;
            const endNode = this.moveTree.getEndOfActiveLine();
            const matchLine = this.moveTree.getLineToNode(endNode.id);
            this.savedMatchUci = matchLine.map(n => n.uci);
            this.savedMatchSan = matchLine.map(n => n.san);
            this.setStatus('Обдумывание: ходите за обе стороны');
        }
        else {
            this.isAnalysisMode = false;
            const restoreUci = this.savedMatchUci ?? [];
            const restoreSan = this.savedMatchSan ?? [];
            this.savedMatchUci = null;
            this.savedMatchSan = null;
            this.moveTree.buildLinear(restoreUci, restoreSan);
            this.lastMove = this.rules.loadFromUciList(restoreUci, restoreUci.length);
            this.jumpFlashStart = performance.now();
            this.renderMoveList();
            if (!this.isFinished && this.rules.getTurn() !== this.playerColor) {
                this.setStatus('Бот думает...');
                void this.triggerEngineMove(this.gameGeneration);
            }
            else if (!this.isFinished) {
                const checkSuffix = this.rules.isInCheck(this.playerColor) ? ' • ШАХ!' : '';
                this.setStatus(`Ваш ход${checkSuffix}`);
            }
            else {
                this.setStatus('Партия завершена');
            }
        }
        this.updateModeControls();
    }
    async requestHintMove() {
        if (this.isThinking || this.pendingPromotion) {
            return;
        }
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            return;
        }
        const gen = this.gameGeneration;
        this.isThinking = true;
        const prevStatus = this.ui.statusElement.textContent ?? '';
        this.setStatus('Анализ позиции...');
        const hintLevel = Math.max(14, this.selectedLevel);
        const response = await this.engineClient.requestBestMove(hintLevel, this.rules.getUciHistory(), this.abortController?.signal);
        if (gen !== this.gameGeneration) {
            return;
        }
        this.isThinking = false;
        if (!response.ok || !response.move) {
            this.setStatus(prevStatus);
            return;
        }
        const parsed = this.rules.parseUciToSquares(response.move);
        if (parsed) {
            this.hintArrow = { from: parsed.from, to: parsed.to };
        }
        this.setStatus(`Подсказка: ${response.move}`);
    }
    stepBackward() {
        const parentId = this.moveTree.getParentId();
        if (parentId !== null) {
            this.navigateToNode(parentId);
        }
    }
    stepForward() {
        const nextId = this.moveTree.getNextChildId();
        if (nextId !== null) {
            this.navigateToNode(nextId);
        }
    }
    navigateToNode(targetNodeId) {
        const prevLastMove = this.lastMove;
        const transition = this.moveTree.selectNode(targetNodeId);
        if (!transition.changed) {
            return;
        }
        const undoneMove = transition.isStepBackward ? prevLastMove : null;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.ui.promotionOverlay.classList.add('hidden');
        const uciSeq = transition.line.map(n => n.uci);
        this.lastMove = this.rules.loadFromUciList(uciSeq, uciSeq.length);
        if (transition.isStepForward && this.lastMove) {
            const movedPiece = this.rules.getPiece(this.lastMove.to.file, this.lastMove.to.rank);
            if (movedPiece) {
                this.animation = {
                    piece: movedPiece,
                    from: this.lastMove.from,
                    to: this.lastMove.to,
                    startTime: performance.now(),
                    durationMs: 145
                };
            }
        }
        else if (transition.isStepBackward && undoneMove) {
            const returnedPiece = this.rules.getPiece(undoneMove.from.file, undoneMove.from.rank);
            const restoredSq = undoneMove.isEnPassant
                ? { file: undoneMove.to.file, rank: undoneMove.from.rank }
                : undoneMove.to;
            const restoredPiece = undoneMove.captured
                ? (this.rules.getPiece(restoredSq.file, restoredSq.rank) ?? undefined)
                : undefined;
            if (returnedPiece) {
                this.animation = {
                    piece: returnedPiece,
                    from: undoneMove.to,
                    to: undoneMove.from,
                    startTime: performance.now(),
                    durationMs: 145,
                    restoredPiece,
                    restoredSquare: restoredPiece ? restoredSq : undefined
                };
            }
        }
        else {
            this.animation = null;
            this.jumpFlashStart = performance.now();
        }
        this.renderMoveList();
        this.updateModeControls();
        const endNode = this.moveTree.getEndOfActiveLine();
        const totalPlies = this.moveTree.getLineToNode(endNode.id).length;
        if (this.isReplayMode) {
            this.setStatus(`Просмотр партии: ход ${transition.line.length} из ${totalPlies}`);
        }
        else if (!this.moveTree.isAtEndOfActiveLine()) {
            this.setStatus(`Просмотр хода ${transition.line.length}/${totalPlies}`);
        }
        else if (this.isAnalysisMode) {
            const turnName = this.rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
            this.setStatus(`Обдумывание: ход ${turnName}`);
        }
        else if (!this.isFinished) {
            const checkSuffix = this.rules.isInCheck(this.playerColor) ? ' • ШАХ!' : '';
            this.setStatus(this.rules.getTurn() === this.playerColor ? `Ваш ход${checkSuffix}` : 'Бот думает...');
        }
    }
    handleBoardClick(clientX, clientY) {
        if (this.isPaused || this.isThinking || this.pendingPromotion || this.isReplayMode) {
            return;
        }
        const canInteract = this.isAnalysisMode ||
            (!this.isFinished &&
                this.moveTree.isAtEndOfActiveLine() &&
                this.rules.getTurn() === this.playerColor);
        if (!canInteract) {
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
                this.executeBoardMove(matchingMoves[0]);
                return;
            }
        }
        const piece = this.rules.getPiece(sq.file, sq.rank);
        const allowedColor = this.isAnalysisMode ? this.rules.getTurn() : this.playerColor;
        if (piece && piece.color === allowedColor) {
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
        this.executeBoardMove({ from, to, promotion: promo });
    }
    executeBoardMove(move) {
        const movingPiece = this.rules.getPiece(move.from.file, move.from.rank);
        if (!movingPiece || !this.rules.makeMove(move)) {
            return;
        }
        const uciHistory = this.rules.getUciHistory();
        const sanHistory = this.rules.getSanHistory();
        this.moveTree.appendOrSelect(uciHistory[uciHistory.length - 1], sanHistory[sanHistory.length - 1]);
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.hintArrow = null;
        this.lastMove = move;
        this.animation = {
            piece: movingPiece,
            from: move.from,
            to: move.to,
            startTime: performance.now(),
            durationMs: 170
        };
        this.renderMoveList();
        this.updateModeControls();
        const outcome = this.rules.getOutcome();
        if (this.isAnalysisMode) {
            if (outcome.status === 'CHECKMATE') {
                this.setStatus(`Обдумывание: Мат (${outcome.winner === 'w' ? 'Белые' : 'Чёрные'})`);
            }
            else if (outcome.status !== 'PLAYING') {
                this.setStatus('Обдумывание: Ничья');
            }
            else {
                const turnName = this.rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
                const checkTag = this.rules.isInCheck(this.rules.getTurn()) ? ' • ШАХ!' : '';
                this.setStatus(`Обдумывание: ход ${turnName}${checkTag}`);
            }
            return;
        }
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome, true);
            return;
        }
        this.setStatus('Бот думает...');
        void this.triggerEngineMove(this.gameGeneration);
    }
    async triggerEngineMove(gen) {
        this.isThinking = true;
        this.updateModeControls();
        const response = await this.engineClient.requestBestMove(this.selectedLevel, this.rules.getUciHistory(), this.abortController?.signal);
        if (gen !== this.gameGeneration) {
            return;
        }
        this.isThinking = false;
        this.updateModeControls();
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
        const uciHistory = this.rules.getUciHistory();
        const sanHistory = this.rules.getSanHistory();
        this.moveTree.appendOrSelect(uciHistory[uciHistory.length - 1], sanHistory[sanHistory.length - 1]);
        this.hintArrow = null;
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
        this.renderMoveList();
        this.updateModeControls();
        const outcome = this.rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(outcome, true);
            return;
        }
        const checkSuffix = this.rules.isInCheck(this.playerColor) ? ' • ШАХ!' : '';
        this.setStatus(`Ваш ход${checkSuffix}`);
    }
    finishMatch(outcome, persistHistory) {
        this.isFinished = true;
        this.updateModeControls();
        const info = getChessLevelInfo(this.selectedLevel);
        const uciMoves = this.rules.getUciHistory();
        const sanMoves = this.rules.getSanHistory();
        const movesCount = Math.ceil(uciMoves.length / 2);
        let resultCode = 'DRAW';
        let score = 0;
        if (outcome.status === 'CHECKMATE') {
            if (outcome.winner === this.playerColor) {
                resultCode = 'WIN';
                const nextLevel = Math.min(20, Math.max(this.unlockedLevel, this.selectedLevel + 1));
                const unlockedNew = nextLevel > this.unlockedLevel;
                this.unlockedLevel = nextLevel;
                this.populateLevelSelector();
                score = info.elo + Math.max(50, 400 - movesCount * 4);
                this.setStatus(unlockedNew
                    ? `Победа! Открыт уровень ${nextLevel}`
                    : `Победа над ур. ${this.selectedLevel}!`);
                this.onMatchFinished?.(score, this.unlockedLevel, movesCount);
            }
            else {
                resultCode = 'LOSS';
                score = 0;
                this.setStatus('Мат. Вы проиграли');
                this.onMatchFinished?.(0, this.unlockedLevel, movesCount);
            }
        }
        else {
            resultCode = 'DRAW';
            score = Math.round(info.elo * 0.4);
            this.setStatus(outcome.status === 'STALEMATE' ? 'Ничья (Пат)' : 'Ничья (недостаточно фигур)');
            this.onMatchFinished?.(score, this.unlockedLevel, movesCount);
        }
        if (persistHistory && uciMoves.length > 0) {
            void this.engineClient.saveGameRecord({
                level: this.selectedLevel,
                player_color: this.playerColor,
                result: resultCode,
                score,
                moves_count: movesCount,
                uci_moves: uciMoves.join(' '),
                san_moves: sanMoves.join(' ')
            });
        }
    }
    loadReplayGame(item) {
        this.gameGeneration += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.isReplayMode = true;
        this.isAnalysisMode = false;
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.isThinking = false;
        this.isFinished = true;
        this.playerColor = item.player_color === 'b' ? 'b' : 'w';
        this.selectedLevel = Math.min(20, Math.max(1, item.level));
        this.ui.levelSelect.value = this.selectedLevel.toString();
        this.updateLevelInfo();
        this.updateColorButton();
        const uciTokens = item.uci_moves.trim().split(/\s+/).filter(Boolean);
        this.rules.loadFromUciList(uciTokens);
        const fullUci = this.rules.getUciHistory();
        const fullSan = this.rules.getSanHistory();
        this.moveTree.buildLinear(fullUci, fullSan);
        this.moveTree.selectNode('root');
        this.lastMove = this.rules.loadFromUciList(fullUci, 0);
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.hintArrow = null;
        this.animation = null;
        this.jumpFlashStart = performance.now();
        this.renderMoveList();
        this.updateModeControls();
        this.setStatus(`Просмотр партии (Ур. ${item.level}): используйте < >`);
    }
    renderMoveList() {
        this.notationRenderer.render(this.moveTree.getRoot(), this.moveTree.getCurrentNodeId());
    }
    updateModeControls() {
        this.ui.analysisButton.classList.toggle('active', this.isAnalysisMode);
        this.ui.analysisButton.disabled = this.isReplayMode;
        this.ui.hintButton.disabled = this.isThinking;
        const atStart = this.moveTree.getCurrentNodeId() === 'root';
        const atEnd = this.moveTree.isAtEndOfActiveLine();
        this.ui.navFirstButton.disabled = atStart;
        this.ui.navPrevButton.disabled = atStart;
        this.ui.navNextButton.disabled = atEnd;
        this.ui.navLastButton.disabled = atEnd;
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
            this.renderer.render(this.rules, this.selectedSquare, this.legalMovesForSelected, this.lastMove, this.animation, this.jumpFlashStart, this.playerColor === 'b', this.currentPalette, this.hintArrow, this.isAnalysisMode || this.isReplayMode, now);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }
}
//# sourceMappingURL=ChessGame.js.map