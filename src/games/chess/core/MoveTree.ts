import { MoveNode } from './Types.js';

export class MoveTree {
  private rootNode: MoveNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
  private nodeMap: Map<string, MoveNode> = new Map();
  private preferredChildMap: Map<string, string> = new Map();
  private currentNodeId: string = 'root';
  private nextNodeSeq: number = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.rootNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
    this.nodeMap.clear();
    this.nodeMap.set('root', this.rootNode);
    this.preferredChildMap.clear();
    this.currentNodeId = 'root';
    this.nextNodeSeq = 1;
  }

  public buildLinear(uciList: string[], sanList: string[]): void {
    this.reset();
    let parent = this.rootNode;
    for (let i = 0; i < uciList.length; i++) {
      const id = `n_${this.nextNodeSeq++}`;
      const node: MoveNode = {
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

  public appendOrSelect(uci: string, san: string): MoveNode {
    const parent = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
    const existing = parent.children.find(c => c.uci === uci);
    if (existing) {
      this.preferredChildMap.set(parent.id, existing.id);
      this.currentNodeId = existing.id;
      return existing;
    }
    const id = `n_${this.nextNodeSeq++}`;
    const node: MoveNode = {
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

  public selectNode(targetNodeId: string): {
    changed: boolean;
    isStepForward: boolean;
    isStepBackward: boolean;
    line: MoveNode[];
  } {
    const targetNode = this.nodeMap.get(targetNodeId);
    if (!targetNode || targetNode.id === this.currentNodeId) {
      return { changed: false, isStepForward: false, isStepBackward: false, line: [] };
    }
    const prevNode = this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
    const isStepForward = targetNode.parentId === prevNode.id;
    const isStepBackward = prevNode.parentId === targetNode.id;
    const line = this.getLineToNode(targetNode.id);
    for (let i = 0; i < line.length; i++) {
      const parentId = line[i].parentId ?? 'root';
      this.preferredChildMap.set(parentId, line[i].id);
    }
    this.currentNodeId = targetNode.id;
    return { changed: true, isStepForward, isStepBackward, line };
  }

  public getRoot(): MoveNode {
    return this.rootNode;
  }

  public getCurrentNodeId(): string {
    return this.currentNodeId;
  }

  public getCurrentNode(): MoveNode {
    return this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
  }

  public getParentId(): string | null {
    return this.getCurrentNode().parentId;
  }

  public getNextChildId(): string | null {
    const current = this.getCurrentNode();
    const next = this.getNextChildOnActiveLine(current);
    return next ? next.id : null;
  }

  public getEndOfActiveLine(): MoveNode {
    let cursor = this.getCurrentNode();
    while (cursor.children.length > 0) {
      const next = this.getNextChildOnActiveLine(cursor);
      if (!next) {
        break;
      }
      cursor = next;
    }
    return cursor;
  }

  public isAtEndOfActiveLine(): boolean {
    return this.getCurrentNode().children.length === 0;
  }

  public getLineToNode(nodeId: string): MoveNode[] {
    const line: MoveNode[] = [];
    let cursor = this.nodeMap.get(nodeId) ?? this.rootNode;
    while (cursor.parentId !== null) {
      line.unshift(cursor);
      cursor = this.nodeMap.get(cursor.parentId) ?? this.rootNode;
    }
    return line;
  }

  private getNextChildOnActiveLine(node: MoveNode): MoveNode | null {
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
}
