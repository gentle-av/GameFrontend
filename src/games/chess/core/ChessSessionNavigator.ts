import { ChessBoardAnimator } from '../renderers/ChessBoardAnimator.js';
import { ChessRules } from './ChessRules.js';
import { ChessStatusFormatter } from './ChessStatusFormatter.js';
import { MoveTree } from './MoveTree.js';
import {
  ActiveChessSession,
  ChessMove,
  MoveNode,
  PieceColor,
  SavedChessGame
} from './Types.js';

export interface NavigationOutcome {
  changed: boolean;
  lastMove: ChessMove | null;
  statusText: string | null;
}

export class ChessSessionNavigator {
  private moveTree: MoveTree = new MoveTree();
  private statusFormatter: ChessStatusFormatter = new ChessStatusFormatter();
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

  public buildLinearFromRules(rules: ChessRules): void {
    this.moveTree.buildLinear(rules.getUciHistory(), rules.getSanHistory());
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

  public canPlayerMove(
    isFinished: boolean,
    turn: PieceColor,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): boolean {
    if (this.analysisMode) {
      return true;
    }
    if (this.replayMode) {
      return false;
    }
    if (isFinished || !this.moveTree.isAtEndOfActiveLine()) {
      return false;
    }
    return isTwoPlayers || turn === playerColor;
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
    if (this.replayMode) {
      this.moveTree.selectNode('root');
      const lastMove = rules.loadFromUciList(restoreUci, 0);
      animator.triggerJumpFlash();
      return { entered: false, lastMove };
    }
    const lastMove = rules.loadFromUciList(restoreUci, restoreUci.length);
    animator.triggerJumpFlash();
    return { entered: false, lastMove };
  }

  public getNextMainlineUci(): string | null {
    const current = this.moveTree.getCurrentNode();
    if (current.children.length === 0) {
      return null;
    }
    return current.children[0].uci;
  }

  public getMainlineUci(): string[] {
    const line: string[] = [];
    let cursor = this.moveTree.getRoot();
    while (cursor.children.length > 0) {
      const next = cursor.children[0];
      line.push(next.uci);
      cursor = next;
    }
    return line;
  }

  public getCurrentMainlinePly(): number | null {
    const line = this.moveTree.getLineToNode(this.moveTree.getCurrentNodeId());
    if (line.length === 0) {
      return 0;
    }
    let cursor = this.moveTree.getRoot();
    for (let i = 0; i < line.length; i++) {
      if (cursor.children.length === 0 || cursor.children[0].id !== line[i].id) {
        return null;
      }
      cursor = cursor.children[0];
    }
    return line.length;
  }

  public getCurrentMoveSan(): string | null {
    const current = this.moveTree.getCurrentNode();
    return current.parentId !== null ? current.san : null;
  }

  public getCurrentLineUci(): string[] {
    return this.moveTree.getLineToNode(this.moveTree.getCurrentNodeId()).map(n => n.uci);
  }

  public restoreActiveSession(
    session: ActiveChessSession,
    rules: ChessRules,
    animator: ChessBoardAnimator
  ): ChessMove | null {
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
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): NavigationOutcome {
    return this.goToNode('root', rules, animator, prevLastMove, isFinished, playerColor, isTwoPlayers);
  }

  public goToLast(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): NavigationOutcome {
    return this.goToNode(
      this.moveTree.getEndOfActiveLine().id,
      rules,
      animator,
      prevLastMove,
      isFinished,
      playerColor,
      isTwoPlayers
    );
  }

  public stepBackward(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): NavigationOutcome {
    const parentId = this.moveTree.getParentId();
    if (parentId === null) {
      return { changed: false, lastMove: prevLastMove, statusText: null };
    }
    return this.goToNode(parentId, rules, animator, prevLastMove, isFinished, playerColor, isTwoPlayers);
  }

  public stepForward(
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
  ): NavigationOutcome {
    const nextId = this.moveTree.getNextChildId();
    if (nextId === null) {
      return { changed: false, lastMove: prevLastMove, statusText: null };
    }
    return this.goToNode(nextId, rules, animator, prevLastMove, isFinished, playerColor, isTwoPlayers);
  }

  public goToNode(
    targetNodeId: string,
    rules: ChessRules,
    animator: ChessBoardAnimator,
    prevLastMove: ChessMove | null,
    isFinished: boolean,
    playerColor: PieceColor,
    isTwoPlayers: boolean = false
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
    const totalPlies = this.moveTree.getLineToNode(this.moveTree.getEndOfActiveLine().id).length;
    const statusText = this.statusFormatter.formatNavigation(
      rules,
      transition.line.length,
      totalPlies,
      this.replayMode,
      this.analysisMode,
      this.moveTree.isAtEndOfActiveLine(),
      isFinished,
      playerColor,
      isTwoPlayers
    );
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
}
