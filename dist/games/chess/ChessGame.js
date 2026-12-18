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
        this.jumpFlashStart = 0;
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.rootNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
        this.nodeMap = new Map();
        this.currentNodeId = 'root';
        this.preferredChildMap = new Map();
        this.nextNodeSeq = 1;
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
        this.resetTree();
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
        this.resetTree();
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
        this.ui.historyOverlay.classList.add('hidden');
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
    resetTree() {
        this.rootNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
        this.nodeMap.clear();
        this.nodeMap.set('root', this.rootNode);
        this.preferredChildMap.clear();
        this.currentNodeId = 'root';
        this.nextNodeSeq = 1;
    }
    buildLinearTree(uciList, sanList) {
        this.resetTree();
        let parent = this.rootNode;
        for (let i = 0; i < uciList.length; i++) {
            const id = `n_${this.nextNodeSeq++}`;
            const node = {
                id,
                parentId: parent.id,
                uci: uciList[i],
                san: sanList[i] ?? uciList[i],
                children: []
            };
            parent.children.push(node);
            this.nodeMap.set(id, node);
            this.preferredChildMap.set(parent.id, id);
            parent = node;
        }
        this.currentNodeId = parent.id;
    }
    appendOrSelectMoveNode(uci, san) {
        const parent = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
        const existing = parent.children.find(c => c.uci === uci);
        if (existing) {
            this.preferredChildMap.set(parent.id, existing.id);
            this.currentNodeId = existing.id;
            return existing;
        }
        const id = `n_${this.nextNodeSeq++}`;
        const node = {
            id,
            parentId: parent.id,
            uci,
            san,
            children: []
        };
        parent.children.push(node);
        this.nodeMap.set(id, node);
        this.preferredChildMap.set(parent.id, id);
        this.currentNodeId = id;
        return node;
    }
    getLineToNode(nodeId) {
        const line = [];
        let cursor = this.nodeMap.get(nodeId) ?? this.rootNode;
        while (cursor.parentId !== null) {
            line.unshift(cursor);
            cursor = this.nodeMap.get(cursor.parentId) ?? this.rootNode;
        }
        return line;
    }
    getNextChildOnActiveLine(node) {
        if (node.children.length === 0) {
            return null;
        }
        const preferredId = this.preferredChildMap.get(node.id);
        if (preferredId) {
            const found = node.children.find(c => c.id === preferredId);
            if (found) {
                return found;
            }
        }
        return node.children[0];
    }
    getEndOfActiveLine() {
        let cursor = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
        while (cursor.children.length > 0) {
            const next = this.getNextChildOnActiveLine(cursor);
            if (!next) {
                break;
            }
            cursor = next;
        }
        return cursor;
    }
    isAtEndOfActiveLine() {
        const cursor = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
        return cursor.children.length === 0;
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
        this.ui.analysisButton.addEventListener('click', () => {
            this.toggleAnalysisMode();
        });
        this.ui.hintButton.addEventListener('click', () => {
            void this.requestHintMove();
        });
        this.ui.historyButton.addEventListener('click', () => {
            void this.openHistoryModal();
        });
        this.ui.historyCloseButton.addEventListener('click', () => {
            this.ui.historyOverlay.classList.add('hidden');
        });
        this.ui.historyOverlay.addEventListener('click', (event) => {
            if (event.target === this.ui.historyOverlay) {
                this.ui.historyOverlay.classList.add('hidden');
            }
        });
        this.ui.navFirstButton.addEventListener('click', () => this.navigateToNode('root'));
        this.ui.navPrevButton.addEventListener('click', () => this.stepBackward());
        this.ui.navNextButton.addEventListener('click', () => this.stepForward());
        this.ui.navLastButton.addEventListener('click', () => {
            this.navigateToNode(this.getEndOfActiveLine().id);
        });
        window.addEventListener('keydown', (event) => {
            if (this.isPaused || !this.ui.historyOverlay.classList.contains('hidden')) {
                return;
            }
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                this.stepBackward();
            }
            else if (event.key === 'ArrowRight') {
                event.preventDefault();
                this.stepForward();
            }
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
            const endNode = this.getEndOfActiveLine();
            const matchLine = this.getLineToNode(endNode.id);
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
            this.buildLinearTree(restoreUci, restoreSan);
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
        const current = this.nodeMap.get(this.currentNodeId);
        if (!current || current.parentId === null) {
            return;
        }
        this.navigateToNode(current.parentId);
    }
    stepForward() {
        const current = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
        const next = this.getNextChildOnActiveLine(current);
        if (!next) {
            return;
        }
        this.navigateToNode(next.id);
    }
    navigateToNode(targetNodeId) {
        const targetNode = this.nodeMap.get(targetNodeId);
        if (!targetNode || targetNode.id === this.currentNodeId) {
            return;
        }
        const prevNode = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
        const isStepForward = targetNode.parentId === prevNode.id;
        const isStepBackward = prevNode.parentId === targetNode.id;
        const undoneMove = isStepBackward ? this.lastMove : null;
        const line = this.getLineToNode(targetNode.id);
        for (let i = 0; i < line.length; i++) {
            const parentId = line[i].parentId ?? 'root';
            this.preferredChildMap.set(parentId, line[i].id);
        }
        this.currentNodeId = targetNode.id;
        this.selectedSquare = null;
        this.legalMovesForSelected = [];
        this.pendingPromotion = null;
        this.hintArrow = null;
        this.ui.promotionOverlay.classList.add('hidden');
        const uciSeq = line.map(n => n.uci);
        this.lastMove = this.rules.loadFromUciList(uciSeq, uciSeq.length);
        if (isStepForward && this.lastMove) {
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
        else if (isStepBackward && undoneMove) {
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
        const endNode = this.getEndOfActiveLine();
        const totalPlies = this.getLineToNode(endNode.id).length;
        if (this.isReplayMode) {
            this.setStatus(`Просмотр партии: ход ${line.length} из ${totalPlies}`);
        }
        else if (!this.isAtEndOfActiveLine()) {
            this.setStatus(`Просмотр хода ${line.length}/${totalPlies}`);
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
                this.isAtEndOfActiveLine() &&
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
        const lastUci = uciHistory[uciHistory.length - 1];
        const lastSan = sanHistory[sanHistory.length - 1];
        this.appendOrSelectMoveNode(lastUci, lastSan);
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
        this.appendOrSelectMoveNode(uciHistory[uciHistory.length - 1], sanHistory[sanHistory.length - 1]);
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
    async openHistoryModal() {
        this.ui.historyListElement.innerHTML = '';
        const loading = document.createElement('div');
        loading.className = 'chess-history-empty';
        loading.textContent = 'Загрузка партий...';
        this.ui.historyListElement.appendChild(loading);
        this.ui.historyOverlay.classList.remove('hidden');
        const games = await this.engineClient.fetchSavedGames();
        this.ui.historyListElement.innerHTML = '';
        if (games.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'chess-history-empty';
            empty.textContent = 'Сыгранных партий пока нет. Завершите партию, чтобы она сохранилась.';
            this.ui.historyListElement.appendChild(empty);
            return;
        }
        games.forEach(item => {
            this.ui.historyListElement.appendChild(this.createHistoryRow(item));
        });
    }
    createHistoryRow(item) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'chess-history-item';
        const top = document.createElement('div');
        top.className = 'chess-history-top';
        const badge = document.createElement('span');
        const resultLabel = item.result === 'WIN' ? 'Победа' : item.result === 'LOSS' ? 'Поражение' : 'Ничья';
        badge.className = `chess-history-badge chess-res-${item.result.toLowerCase()}`;
        badge.textContent = resultLabel;
        const meta = document.createElement('span');
        meta.className = 'chess-history-meta';
        const colorText = item.player_color === 'b' ? 'Чёрные' : 'Белые';
        meta.textContent = `Ур. ${item.level} • ${colorText} • ${item.moves_count} ход.`;
        const date = document.createElement('span');
        date.className = 'chess-history-date';
        date.textContent = this.formatDate(item.played_at);
        top.append(badge, meta, date);
        const preview = document.createElement('div');
        preview.className = 'chess-history-moves';
        preview.textContent = this.formatSanPreview(item.san_moves);
        row.append(top, preview);
        row.addEventListener('click', () => {
            this.loadReplayGame(item);
        });
        return row;
    }
    loadReplayGame(item) {
        this.gameGeneration += 1;
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.ui.historyOverlay.classList.add('hidden');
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
        this.buildLinearTree(fullUci, fullSan);
        this.currentNodeId = 'root';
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
        const container = this.ui.movesListElement;
        container.innerHTML = '';
        if (this.rootNode.children.length === 0) {
            const placeholder = document.createElement('span');
            placeholder.className = 'chess-moves-empty';
            placeholder.textContent = 'Ходы партии появятся здесь...';
            container.appendChild(placeholder);
            return;
        }
        this.renderBranch(container, this.rootNode, 0, false);
        const activeChip = container.querySelector('.chess-move-chip.active');
        if (activeChip) {
            activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
    }
    renderBranch(container, startParent, startPlyIndex, isSubVariation) {
        let parent = startParent;
        let plyIndex = startPlyIndex;
        while (parent.children.length > 0) {
            const mainChild = parent.children[0];
            const sideChildren = parent.children.slice(1);
            const isWhiteMove = plyIndex % 2 === 0;
            const moveNum = Math.floor(plyIndex / 2) + 1;
            if (isWhiteMove || plyIndex === startPlyIndex) {
                const numSpan = document.createElement('span');
                numSpan.className = 'chess-move-num';
                numSpan.textContent = isWhiteMove ? `${moveNum}.` : `${moveNum}...`;
                container.appendChild(numSpan);
            }
            container.appendChild(this.createMoveChip(mainChild));
            if (sideChildren.length > 0) {
                sideChildren.forEach(altChild => {
                    const branchWrap = document.createElement('span');
                    branchWrap.className = isSubVariation
                        ? 'chess-variation chess-variation-nested'
                        : 'chess-variation';
                    const openBracket = document.createElement('span');
                    openBracket.className = 'chess-var-bracket';
                    openBracket.textContent = '(';
                    branchWrap.appendChild(openBracket);
                    this.renderAlternativeChain(branchWrap, altChild, plyIndex);
                    const closeBracket = document.createElement('span');
                    closeBracket.className = 'chess-var-bracket';
                    closeBracket.textContent = ')';
                    branchWrap.appendChild(closeBracket);
                    container.appendChild(branchWrap);
                });
            }
            parent = mainChild;
            plyIndex += 1;
        }
    }
    renderAlternativeChain(container, firstNode, firstPlyIndex) {
        const isWhiteFirst = firstPlyIndex % 2 === 0;
        const firstMoveNum = Math.floor(firstPlyIndex / 2) + 1;
        const numSpan = document.createElement('span');
        numSpan.className = 'chess-move-num';
        numSpan.textContent = isWhiteFirst ? `${firstMoveNum}.` : `${firstMoveNum}...`;
        container.appendChild(numSpan);
        container.appendChild(this.createMoveChip(firstNode));
        if (firstNode.children.length > 0) {
            this.renderBranch(container, firstNode, firstPlyIndex + 1, true);
        }
    }
    createMoveChip(node) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = node.id === this.currentNodeId ? 'chess-move-chip active' : 'chess-move-chip';
        btn.textContent = node.san;
        btn.addEventListener('click', () => this.navigateToNode(node.id));
        return btn;
    }
    updateModeControls() {
        this.ui.analysisButton.classList.toggle('active', this.isAnalysisMode);
        this.ui.analysisButton.disabled = this.isReplayMode;
        this.ui.hintButton.disabled = this.isThinking;
        const atStart = this.currentNodeId === 'root';
        const atEnd = this.isAtEndOfActiveLine();
        this.ui.navFirstButton.disabled = atStart;
        this.ui.navPrevButton.disabled = atStart;
        this.ui.navNextButton.disabled = atEnd;
        this.ui.navLastButton.disabled = atEnd;
    }
    formatSanPreview(sanString) {
        const tokens = sanString.trim().split(/\s+/).filter(Boolean);
        if (tokens.length === 0) {
            return '—';
        }
        const parts = [];
        for (let i = 0; i < Math.min(tokens.length, 16); i += 2) {
            const num = Math.floor(i / 2) + 1;
            const w = tokens[i];
            const b = tokens[i + 1] ?? '';
            parts.push(`${num}. ${w} ${b}`.trim());
        }
        return tokens.length > 16 ? `${parts.join(' ')} ...` : parts.join(' ');
    }
    formatDate(raw) {
        const parts = raw.split(' ');
        if (parts.length !== 2) {
            return raw;
        }
        const d = parts[0].split('-');
        const t = parts[1].split(':');
        if (d.length !== 3 || t.length < 2) {
            return raw;
        }
        return `${d[2]}.${d[1]} ${t[0]}:${t[1]}`;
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