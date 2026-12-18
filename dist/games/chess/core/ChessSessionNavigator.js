import { ChessStatusFormatter } from './ChessStatusFormatter.js';
import { MoveTree } from './MoveTree.js';
export class ChessSessionNavigator {
    constructor() {
        this.moveTree = new MoveTree();
        this.statusFormatter = new ChessStatusFormatter();
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.analysisMode = false;
        this.replayMode = false;
    }
    reset() {
        this.moveTree.reset();
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.analysisMode = false;
        this.replayMode = false;
    }
    isAnalysisMode() {
        return this.analysisMode;
    }
    isReplayMode() {
        return this.replayMode;
    }
    isAnalysisOrReplay() {
        return this.analysisMode || this.replayMode;
    }
    canPlayerMove(isFinished, turn, playerColor) {
        if (this.replayMode) {
            return false;
        }
        if (this.analysisMode) {
            return true;
        }
        return !isFinished && this.moveTree.isAtEndOfActiveLine() && turn === playerColor;
    }
    recordLatestMove(rules) {
        const uciHistory = rules.getUciHistory();
        const sanHistory = rules.getSanHistory();
        this.moveTree.appendOrSelect(uciHistory[uciHistory.length - 1], sanHistory[sanHistory.length - 1]);
    }
    toggleAnalysis(rules, animator) {
        if (this.replayMode) {
            return null;
        }
        animator.clearAnimation();
        if (!this.analysisMode) {
            this.analysisMode = true;
            const matchLine = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id);
            this.savedMatchUci = matchLine.map(n => n.uci);
            this.savedMatchSan = matchLine.map(n => n.san);
            return { entered: true, lastMove: null };
        }
        this.analysisMode = false;
        const restoreUci = this.savedMatchUci ?? [];
        const restoreSan = this.savedMatchSan ?? [];
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        this.moveTree.buildLinear(restoreUci, restoreSan);
        const lastMove = rules.loadFromUciList(restoreUci, restoreUci.length);
        animator.triggerJumpFlash();
        return { entered: false, lastMove };
    }
    restoreActiveSession(session, rules, animator) {
        this.replayMode = false;
        this.analysisMode = false;
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        const uciTokens = session.uci_moves.trim().split(/\s+/).filter(Boolean);
        const lastMove = rules.loadFromUciList(uciTokens);
        const fullUci = rules.getUciHistory();
        const fullSan = rules.getSanHistory();
        this.moveTree.buildLinear(fullUci, fullSan);
        animator.triggerJumpFlash();
        return lastMove;
    }
    loadReplay(item, rules, animator) {
        this.replayMode = true;
        this.analysisMode = false;
        this.savedMatchUci = null;
        this.savedMatchSan = null;
        const uciTokens = item.uci_moves.trim().split(/\s+/).filter(Boolean);
        rules.loadFromUciList(uciTokens);
        const fullUci = rules.getUciHistory();
        const fullSan = rules.getSanHistory();
        this.moveTree.buildLinear(fullUci, fullSan);
        this.moveTree.selectNode('root');
        const lastMove = rules.loadFromUciList(fullUci, 0);
        animator.triggerJumpFlash();
        return lastMove;
    }
    goToFirst(rules, animator, prevLastMove, isFinished, playerColor) {
        return this.goToNode('root', rules, animator, prevLastMove, isFinished, playerColor);
    }
    goToLast(rules, animator, prevLastMove, isFinished, playerColor) {
        return this.goToNode(this.moveTree.getEndOfActiveLine().id, rules, animator, prevLastMove, isFinished, playerColor);
    }
    stepBackward(rules, animator, prevLastMove, isFinished, playerColor) {
        const parentId = this.moveTree.getParentId();
        if (parentId === null) {
            return { changed: false, lastMove: prevLastMove, statusText: null };
        }
        return this.goToNode(parentId, rules, animator, prevLastMove, isFinished, playerColor);
    }
    stepForward(rules, animator, prevLastMove, isFinished, playerColor) {
        const nextId = this.moveTree.getNextChildId();
        if (nextId === null) {
            return { changed: false, lastMove: prevLastMove, statusText: null };
        }
        return this.goToNode(nextId, rules, animator, prevLastMove, isFinished, playerColor);
    }
    goToNode(targetNodeId, rules, animator, prevLastMove, isFinished, playerColor) {
        const transition = this.moveTree.selectNode(targetNodeId);
        if (!transition.changed) {
            return { changed: false, lastMove: prevLastMove, statusText: null };
        }
        const uciSeq = transition.line.map(n => n.uci);
        const lastMove = rules.loadFromUciList(uciSeq, uciSeq.length);
        if (transition.isStepForward && lastMove) {
            const piece = rules.getPiece(lastMove.to.file, lastMove.to.rank);
            if (piece) {
                animator.animateMove(piece, lastMove, 145);
            }
        }
        else if (transition.isStepBackward && prevLastMove) {
            animator.animateUndoMove(rules, prevLastMove, 145);
        }
        else {
            animator.triggerJumpFlash();
        }
        const totalPlies = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id).length;
        const statusText = this.statusFormatter.formatNavigation(rules, transition.line.length, totalPlies, this.replayMode, this.analysisMode, this.moveTree.isAtEndOfActiveLine(), isFinished, playerColor);
        return { changed: true, lastMove, statusText };
    }
    getRootNode() {
        return this.moveTree.getRoot();
    }
    getCurrentNodeId() {
        return this.moveTree.getCurrentNodeId();
    }
    getNavFlags() {
        return {
            atStart: this.moveTree.getCurrentNodeId() === 'root',
            atEnd: this.moveTree.isAtEndOfActiveLine()
        };
    }
}
//# sourceMappingURL=ChessSessionNavigator.js.map