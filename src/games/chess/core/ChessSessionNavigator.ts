import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessRules } from './ChessRules.js';
import { MoveTree } from './MoveTree.js';
import { ChessMove, MoveNode, PieceColor, SavedChessGame } from './Types.js';

export interface NavigationOutcome {
  changed: boolean;
  lastMove: ChessMove | null;
  statusText: string | null;
}

export class ChessSessionNavigator {
  private moveTree: MoveTree = new MoveTree();
  private savedMatchUci: string[] | null = null;
  private savedMatchSan: string[] | null = null;
  private analysisMode: boolean = false;
  private replayMode: boolean = false;

  public reset(): void {
    this.moveTree.reset();
    this.savedMatchUci = null;
    this.savedMatchSan = null;
    this.analysisMode = false;
    this.replayMode = false;
  }

  public isAnalysisMode(): boolean {
    return this.analysisMode;
  }

  public isReplayMode(): boolean {
    return this.replayMode;
  }

  public isAnalysisOrReplay(): boolean {
    return this.analysisMode || this.replayMode;
  }

  public canPlayerMove(isFinished: boolean, turn: PieceColor, playerColor: PieceColor): boolean {
    if (this.replayMode) {
      return false;
    }
    if (this.analysisMode) {
      return true;
    }
    return !isFinished && this.moveTree.isAtEndOfActiveLine() && turn === playerColor;
  }

  public recordLatestMove(rules: ChessRules): void {
    const uciHistory = rules.getUciHistory();
    const sanHistory = rules.getSanHistory();
    this.moveTree.appendOrSelect(
      uciHistory[uciHistory.length - 1],
      sanHistory[sanHistory.length - 1]
    );
  }

  public toggleAnalysis(
    rules: ChessRules,
    animator: ChessBoardAnimator
  ): { entered: boolean; lastMove: ChessMove | null } | null {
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

  public loadReplay(
    item: SavedChessGame,
    rules: ChessRules,
    animator: ChessBoardAnimator
  ): ChessMove | null {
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

  public goToFirst(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean
  ): NavigationOutcome {
    return this.goToNode('root', rules, animator, prevLastMove, isFinished);
  }

  public goToLast(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean
  ): NavigationOutcome {
    return this.goToNode(
      this.moveTree.getEndOfActiveLine().id,
      rules,
      animator,
      prevLastMove,
      isFinished
    );
  }

  public stepBackward(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean
  ): NavigationOutcome {
    const parentId = this.moveTree.getParentId();
    if (parentId === null) {
      return { changed: false, lastMove: prevLastMove, statusText: null };
    }
    return this.goToNode(parentId, rules, animator, prevLastMove, isFinished);
  }

  public stepForward(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean
  ): NavigationOutcome {
    const nextId = this.moveTree.getNextChildId();
    if (nextId === null) {
      return { changed: false, lastMove: prevLastMove, statusText: null };
    }
    return this.goToNode(nextId, rules, animator, prevLastMove, isFinished);
  }

  public goToNode(
    targetNodeId: string,
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean
  ): NavigationOutcome {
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
    } else if (transition.isStepBackward && prevLastMove) {
      animator.animateUndoMove(rules, prevLastMove, 145);
    } else {
      animator.triggerJumpFlash();
    }
    const statusText = this.buildNavigationStatus(rules, transition.line.length, isFinished);
    return { changed: true, lastMove, statusText };
  }

  public getRootNode(): MoveNode {
    return this.moveTree.getRoot();
  }

  public getCurrentNodeId(): string {
    return this.moveTree.getCurrentNodeId();
  }

  public getNavFlags(): { atStart: boolean; atEnd: boolean } {
    return {
      atStart: this.moveTree.getCurrentNodeId() === 'root',
      atEnd: this.moveTree.isAtEndOfActiveLine()
    };
  }

  private buildNavigationStatus(
    rules: ChessRules,
    currentPly: number,
    isFinished: boolean
  ): string | null {
    const totalPlies = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id).length;
    if (this.replayMode) {
      return `Просмотр партии: ход ${currentPly} из ${totalPlies}`;
    }
    if (!this.moveTree.isAtEndOfActiveLine()) {
      return `Просмотр хода ${currentPly}/${totalPlies}`;
    }
    if (this.analysisMode) {
      const turnName = rules.getTurn() === 'w' ? 'Белых' : 'Чёрных';
      return `Обдумывание: ход ${turnName}`;
    }
    if (!isFinished) {
      return '__PLAYER_TURN__';
    }
    return null;
  }
}
