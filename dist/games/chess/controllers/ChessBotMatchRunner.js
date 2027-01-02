import { TWO_PLAYERS_LEVEL } from '../core/ChessLevels.js';
import { ChessMatchEvaluator } from '../core/ChessMatchEvaluator.js';
import { ChessStatusFormatter } from '../core/ChessStatusFormatter.js';
export class ChessBotMatchRunner {
    constructor(engine, tracker, scorer, callbacks) {
        this.evaluator = new ChessMatchEvaluator();
        this.statusFormatter = new ChessStatusFormatter();
        this.engine = engine;
        this.tracker = tracker;
        this.scorer = scorer;
        this.callbacks = callbacks;
    }
    evaluatePlayerMove(selectedLevel, ply, uciBefore, playerMoveUci, savePromise) {
        void savePromise.then(() => this.scorer.evaluateMoveAsync({
            level: selectedLevel,
            getSessionId: () => this.tracker.getSessionId(),
            ply,
            movesBefore: uciBefore,
            playerMove: playerMoveUci
        }));
    }
    async triggerBotMove(rules, navigator, animator, analysis, playerColor, selectedLevel, unlockedLevel = selectedLevel) {
        this.tracker.markTurnStart();
        const res = await this.engine.requestMove(selectedLevel, rules.getUciHistory());
        if (res.cancelled) {
            return;
        }
        if (!res.move) {
            this.callbacks.onStatus(`Ошибка: ${res.error ?? 'нет ответа'}`);
            return;
        }
        const movedSide = rules.getTurn();
        const botPiece = rules.getPiece(res.move.charCodeAt(0) - 97, res.move.charCodeAt(1) - 49);
        const applied = rules.makeUciMove(res.move);
        if (!applied) {
            this.callbacks.onStatus(`Некорректный ход движка: ${res.move}`);
            return;
        }
        navigator.recordLatestMove(rules);
        void this.tracker.recordMove(rules, false);
        analysis.clearArrows();
        this.callbacks.onLastMove(applied);
        if (botPiece) {
            animator.animateMove(botPiece, applied, 190);
        }
        this.callbacks.onSyncUi();
        this.callbacks.onRenderCaptured();
        if (analysis.isEnabled()) {
            void analysis.refresh(rules, navigator, this.scorer);
        }
        const outcome = rules.getOutcome();
        if (outcome.status !== 'PLAYING') {
            this.finishMatch(rules, outcome, playerColor, selectedLevel, unlockedLevel);
            return;
        }
        this.callbacks.onBotMoveCommitted?.(movedSide, rules.getTurn());
        this.tracker.markTurnStart();
        this.callbacks.onStatus(this.statusFormatter.formatPlayerTurn(rules, playerColor, false));
    }
    finishMatch(rules, outcome, playerColor, selectedLevel, unlockedLevel) {
        this.callbacks.onFinishedState();
        this.callbacks.onSyncUi();
        const uciMoves = rules.getUciHistory();
        const evaluated = this.evaluator.evaluate(outcome, playerColor, selectedLevel, unlockedLevel, uciMoves.length, this.scorer.getScore());
        const title = outcome.status === 'CHECKMATE'
            ? selectedLevel === TWO_PLAYERS_LEVEL
                ? `МАТ! ПОБЕДИЛИ ${outcome.winner === 'w' ? 'БЕЛЫЕ' : 'ЧЁРНЫЕ'}`
                : evaluated.resultCode === 'WIN'
                    ? 'МАТ! ВЫ ПОБЕДИЛИ'
                    : 'МАТ! ВЫ ПРОИГРАЛИ'
            : outcome.status === 'STALEMATE'
                ? 'НИЧЬЯ • ПАТ'
                : 'НИЧЬЯ';
        const bannerSubtitle = evaluated.nextUnlockedLevel > unlockedLevel
            ? `ОТКРЫТ УРОВЕНЬ ${evaluated.nextUnlockedLevel}`
            : `ХОДОВ: ${evaluated.movesCount}`;
        this.callbacks.onGameOverBanner({
            title,
            subtitle: bannerSubtitle,
            tone: evaluated.resultCode,
            startTime: performance.now()
        });
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(evaluated.resultCode === 'WIN' ? [30, 40, 60] : [55, 35, 90]);
        }
        if (evaluated.nextUnlockedLevel > unlockedLevel) {
            this.callbacks.onLevelUnlocked(evaluated.nextUnlockedLevel);
        }
        this.callbacks.onScoreChanged(evaluated.score, null);
        this.callbacks.onStatus(evaluated.statusText);
        if (selectedLevel !== TWO_PLAYERS_LEVEL) {
            this.callbacks.onMatchFinished?.(evaluated.score, Math.max(unlockedLevel, evaluated.nextUnlockedLevel), evaluated.movesCount);
        }
        if (uciMoves.length > 0) {
            void this.tracker
                .completeSession(evaluated.resultCode, evaluated.score, evaluated.movesCount, uciMoves.join(' '), rules.getSanHistory().join(' '))
                .then(res => {
                const d = res.ratingDelta;
                if (d !== undefined && d !== 0 && res.ratings) {
                    const sign = d > 0 ? `+${d}` : `${d}`;
                    this.callbacks.onStatus(`${evaluated.statusText} • Рейтинг: ${res.ratings.bot_elo} (${sign})`);
                }
            });
        }
    }
}
//# sourceMappingURL=ChessBotMatchRunner.js.map