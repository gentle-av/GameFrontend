import { ChessHintAdvisor } from '../core/ChessHintAdvisor.js';
export class ChessPuzzleRunner {
    constructor(api, callbacks) {
        this.hintAdvisor = new ChessHintAdvisor();
        this.active = false;
        this.phase = 'ALL';
        this.currentPuzzle = null;
        this.solutionTokens = [];
        this.solutionStep = 0;
        this.completedCurrent = false;
        this.loading = false;
        this.replyTimerId = null;
        this.api = api;
        this.callbacks = callbacks;
    }
    isActive() {
        return this.active;
    }
    isLoading() {
        return this.loading;
    }
    isCompleted() {
        return this.completedCurrent;
    }
    getPhase() {
        return this.phase;
    }
    getCurrentPuzzle() {
        return this.currentPuzzle;
    }
    getPlayerColor() {
        return this.currentPuzzle?.player_color ?? 'w';
    }
    stop() {
        this.active = false;
        this.currentPuzzle = null;
        this.solutionTokens = [];
        this.solutionStep = 0;
        this.completedCurrent = false;
        this.callbacks.onHideHint();
        if (this.replyTimerId !== null) {
            window.clearTimeout(this.replyTimerId);
            this.replyTimerId = null;
        }
    }
    async startTraining(phase, rules, navigator, animator, analysis) {
        this.stop();
        this.active = true;
        this.phase = phase;
        await this.loadNext(rules, navigator, animator, analysis, 0);
    }
    async scanGamesForPuzzles(rules, navigator, animator, analysis) {
        if (this.loading) {
            return;
        }
        this.loading = true;
        this.callbacks.onSyncUi();
        this.callbacks.onStatus('Stockfish проверяет ваши ошибки в партиях...');
        const res = await this.api.generateFromHistory();
        this.loading = false;
        if (!this.active) {
            return;
        }
        if (res.ratings) {
            this.callbacks.onRatingsUpdated(res.ratings);
        }
        if (res.summary) {
            this.callbacks.onSummaryUpdated(res.summary);
        }
        if (!res.ok) {
            this.callbacks.onStatus(res.error ?? 'Ошибка генерации задач');
            this.callbacks.onSyncUi();
            return;
        }
        if (res.scannedGames === 0) {
            this.callbacks.onStatus('Все партии с ошибками уже проверены');
            this.callbacks.onSyncUi();
            return;
        }
        if (res.created > 0) {
            this.callbacks.onStatus(`Найдено задач с ясным выигрышем: ${res.created}`);
        }
        else {
            this.callbacks.onStatus(`Проверено партий: ${res.scannedGames}, ясных выигрышей в 2-3 хода нет`);
        }
        await this.loadNext(rules, navigator, animator, analysis, this.currentPuzzle?.id ?? 0);
    }
    async loadNext(rules, navigator, animator, analysis, excludeId) {
        if (!this.active || this.loading) {
            return;
        }
        if (this.replyTimerId !== null) {
            window.clearTimeout(this.replyTimerId);
            this.replyTimerId = null;
        }
        this.callbacks.onHideHint();
        this.loading = true;
        this.callbacks.onSyncUi();
        this.callbacks.onStatus('Загрузка задачи...');
        const skipId = excludeId !== undefined ? excludeId : (this.currentPuzzle?.id ?? 0);
        const res = await this.api.fetchNextPuzzle(this.phase, skipId);
        this.loading = false;
        if (!this.active) {
            return;
        }
        if (res.ratings) {
            this.callbacks.onRatingsUpdated(res.ratings);
        }
        if (res.summary) {
            this.callbacks.onSummaryUpdated(res.summary);
        }
        if (!res.ok) {
            this.callbacks.onSyncUi();
            this.callbacks.onStatus(res.error ?? 'Сервер задач не отвечает');
            return;
        }
        if (!res.puzzle) {
            this.currentPuzzle = null;
            rules.reset();
            navigator.reset();
            this.callbacks.onLastMove(null);
            this.callbacks.onRenderCaptured();
            this.callbacks.onSyncUi();
            this.callbacks.onStatus('Задач пока нет — нажмите «⚡ Собрать»');
            return;
        }
        this.applyPuzzleToBoard(res.puzzle, rules, navigator, animator, analysis);
    }
    showSolutionHint(rules, analysis) {
        void analysis;
        if (!this.active || !this.currentPuzzle || this.completedCurrent) {
            return false;
        }
        const expectedUci = this.solutionTokens[this.solutionStep];
        if (!expectedUci) {
            return false;
        }
        const advice = this.hintAdvisor.buildAdvice(rules, expectedUci);
        this.callbacks.onShowHint(advice);
        return true;
    }
    handlePlayerMove(move, rules, navigator, animator, analysis) {
        void move;
        if (!this.active || !this.currentPuzzle || this.completedCurrent || this.loading) {
            return;
        }
        const uciAfter = rules.getUciHistory();
        const playedUci = uciAfter[uciAfter.length - 1];
        const expectedUci = this.solutionTokens[this.solutionStep];
        if (!expectedUci) {
            return;
        }
        const isMatch = playedUci === expectedUci ||
            (playedUci.length === 5 && expectedUci.length === 4 && playedUci.startsWith(expectedUci));
        if (!isMatch) {
            this.finishPuzzleAttempt(false, rules, navigator, analysis);
            return;
        }
        analysis.clearArrows();
        this.callbacks.onHideHint();
        this.solutionStep += 1;
        if (this.solutionStep >= this.solutionTokens.length) {
            this.finishPuzzleAttempt(true, rules, navigator, analysis);
            return;
        }
        const opponentReplyUci = this.solutionTokens[this.solutionStep];
        this.callbacks.onStatus('Верно! Ответ соперника...');
        this.replyTimerId = window.setTimeout(() => {
            this.replyTimerId = null;
            if (!this.active || !this.currentPuzzle || this.completedCurrent) {
                return;
            }
            const oppPiece = rules.getPiece(opponentReplyUci.charCodeAt(0) - 97, opponentReplyUci.charCodeAt(1) - 49);
            const applied = rules.makeUciMove(opponentReplyUci);
            if (!applied) {
                this.finishPuzzleAttempt(true, rules, navigator, analysis);
                return;
            }
            navigator.recordLatestMove(rules);
            this.solutionStep += 1;
            this.callbacks.onLastMove(applied);
            if (oppPiece) {
                animator.animateMove(oppPiece, applied, 180);
            }
            this.callbacks.onRenderCaptured();
            this.callbacks.onSyncUi();
            if (this.solutionStep >= this.solutionTokens.length) {
                this.finishPuzzleAttempt(true, rules, navigator, analysis);
            }
            else {
                this.callbacks.onStatus(this.formatPromptStatus());
            }
        }, 320);
    }
    applyPuzzleToBoard(puzzle, rules, navigator, animator, analysis) {
        this.currentPuzzle = puzzle;
        this.solutionTokens = puzzle.solution_uci.trim().split(/\s+/).filter(Boolean);
        this.solutionStep = 0;
        this.completedCurrent = false;
        this.callbacks.onHideHint();
        analysis.reset();
        animator.reset();
        const initialMoves = puzzle.initial_uci_moves.trim().split(/\s+/).filter(Boolean);
        const lastMove = rules.loadFromUciList(initialMoves);
        navigator.buildLinearFromRules(rules);
        if (lastMove) {
            const movedPiece = rules.getPiece(lastMove.to.file, lastMove.to.rank);
            if (movedPiece) {
                animator.animateMove(movedPiece, lastMove, 200);
            }
        }
        this.callbacks.onOrientation(puzzle.player_color);
        this.callbacks.onLastMove(lastMove);
        this.callbacks.onRenderCaptured();
        this.callbacks.onSyncUi();
        this.callbacks.onStatus(this.formatPromptStatus());
    }
    finishPuzzleAttempt(solved, rules, navigator, analysis) {
        this.completedCurrent = true;
        this.callbacks.onHideHint();
        analysis.clearArrows();
        this.callbacks.onSyncUi();
        const puzzle = this.currentPuzzle;
        const phaseLabel = this.getPhaseLabel(puzzle?.phase ?? 'MIDDLEGAME');
        if (puzzle) {
            void this.api.recordAttempt(puzzle.id, solved).then(res => {
                if (res.summary) {
                    this.callbacks.onSummaryUpdated(res.summary);
                }
                if (res.ratings) {
                    this.callbacks.onRatingsUpdated(res.ratings, res.ratingDelta);
                }
                if (!this.active || this.currentPuzzle?.id !== puzzle.id) {
                    return;
                }
                const delta = res.ratingDelta ?? 0;
                const deltaText = delta === 0 ? '' : delta > 0 ? ` (+${delta})` : ` (${delta})`;
                if (solved) {
                    this.callbacks.onStatus(`✅ Решено${deltaText}! (${phaseLabel}) • Нажмите «Следующая»`);
                }
                else {
                    this.callbacks.onStatus(`❌ Неверно — поражение${deltaText} (${phaseLabel}) • Нажмите «Следующая»`);
                }
            });
        }
        if (solved) {
            this.callbacks.onStatus(`✅ Решено! (${phaseLabel}) • Нажмите «Следующая»`);
        }
        else {
            this.callbacks.onStatus(`❌ Неверно — поражение (${phaseLabel}) • Нажмите «Следующая»`);
        }
        if (analysis.isEnabled()) {
            void analysis.refresh(rules, navigator, null);
        }
    }
    formatPromptStatus() {
        if (!this.currentPuzzle) {
            return 'Выберите задачу';
        }
        const sideLabel = this.currentPuzzle.player_color === 'w' ? 'Белых' : 'Чёрных';
        const totalPlayerMoves = Math.max(1, Math.ceil(this.solutionTokens.length / 2));
        const currentMoveNum = Math.floor(this.solutionStep / 2) + 1;
        const movesLabel = totalPlayerMoves === 2 ? 'в 2 хода' : `в ${totalPlayerMoves} хода`;
        const stepTag = totalPlayerMoves > 1 ? ` • ход ${currentMoveNum}/${totalPlayerMoves}` : '';
        const hint = this.currentPuzzle.theme_hint || `Выигрыш ${movesLabel}`;
        return `${hint}${stepTag} (${sideLabel})`;
    }
    getPhaseLabel(phase) {
        if (phase === 'OPENING') {
            return 'Дебют';
        }
        if (phase === 'ENDGAME') {
            return 'Эндшпиль';
        }
        return 'Миттельшпиль';
    }
}
//# sourceMappingURL=ChessPuzzleRunner.js.map