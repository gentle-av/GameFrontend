import { MoveEvalEntry, MoveNode, MoveQuality } from '../core/Types.js';

const QUALITY_META: Record<MoveQuality, { glyph: string; label: string; css: string }> = {
  BEST: { glyph: '!', label: 'Лучший ход', css: 'chess-q-best' },
  GOOD: { glyph: '', label: 'Хороший ход', css: 'chess-q-good' },
  INACCURACY: { glyph: '?!', label: 'Неточность', css: 'chess-q-inaccuracy' },
  MISTAKE: { glyph: '?', label: 'Ошибка', css: 'chess-q-mistake' },
  BLUNDER: { glyph: '??', label: 'Зевок', css: 'chess-q-blunder' }
};

export class MoveNotationRenderer {
  private container: HTMLElement;
  private onSelectNode: (nodeId: string) => void;

  constructor(container: HTMLElement, onSelectNode: (nodeId: string) => void) {
    this.container = container;
    this.onSelectNode = onSelectNode;
  }

  public render(
    rootNode: MoveNode,
    currentNodeId: string,
    getEvalForPly?: (ply: number) => MoveEvalEntry | undefined
  ): void {
    this.container.innerHTML = '';
    if (rootNode.children.length === 0) {
      const placeholder = document.createElement('span');
      placeholder.className = 'chess-moves-empty';
      placeholder.textContent = 'Ходы партии появятся здесь...';
      this.container.appendChild(placeholder);
      return;
    }
    this.renderBranch(this.container, rootNode, 0, false, currentNodeId, getEvalForPly);
    const activeChip = this.container.querySelector<HTMLElement>('.chess-move-chip.active');
    if (activeChip) {
      const chipTop = activeChip.offsetTop - this.container.offsetTop;
      const chipBottom = chipTop + activeChip.offsetHeight;
      const viewTop = this.container.scrollTop;
      const viewBottom = viewTop + this.container.clientHeight;
      if (chipTop < viewTop) {
        this.container.scrollTop = chipTop;
      } else if (chipBottom > viewBottom) {
        this.container.scrollTop = chipBottom - this.container.clientHeight;
      }
    }
  }

  private renderBranch(
    target: HTMLElement,
    startParent: MoveNode,
    startPlyIndex: number,
    isSubVariation: boolean,
    currentNodeId: string,
    getEvalForPly?: (ply: number) => MoveEvalEntry | undefined
  ): void {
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
        target.appendChild(numSpan);
      }
      const evalEntry = !isSubVariation ? getEvalForPly?.(plyIndex + 1) : undefined;
      target.appendChild(this.createMoveChip(mainChild, currentNodeId, evalEntry));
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
          this.renderAlternativeChain(branchWrap, altChild, plyIndex, currentNodeId);
          const closeBracket = document.createElement('span');
          closeBracket.className = 'chess-var-bracket';
          closeBracket.textContent = ')';
          branchWrap.appendChild(closeBracket);
          target.appendChild(branchWrap);
        });
      }
      parent = mainChild;
      plyIndex += 1;
    }
  }

  private renderAlternativeChain(
    target: HTMLElement,
    firstNode: MoveNode,
    firstPlyIndex: number,
    currentNodeId: string
  ): void {
    const isWhiteFirst = firstPlyIndex % 2 === 0;
    const firstMoveNum = Math.floor(firstPlyIndex / 2) + 1;
    const numSpan = document.createElement('span');
    numSpan.className = 'chess-move-num';
    numSpan.textContent = isWhiteFirst ? `${firstMoveNum}.` : `${firstMoveNum}...`;
    target.appendChild(numSpan);
    target.appendChild(this.createMoveChip(firstNode, currentNodeId));
    if (firstNode.children.length > 0) {
      this.renderBranch(target, firstNode, firstPlyIndex + 1, true, currentNodeId);
    }
  }

  private createMoveChip(
    node: MoveNode,
    currentNodeId: string,
    evalEntry?: MoveEvalEntry
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    const meta = evalEntry ? QUALITY_META[evalEntry.quality] : null;
    const classes = ['chess-move-chip'];
    if (node.id === currentNodeId) {
      classes.push('active');
    }
    if (meta && meta.glyph) {
      classes.push(meta.css);
    }
    btn.className = classes.join(' ');
    btn.textContent = meta && meta.glyph ? `${node.san}${meta.glyph}` : node.san;
    if (evalEntry && meta) {
      const sign = evalEntry.points > 0 ? '+' : '';
      const bestHint = evalEntry.best_move ? `, лучший: ${evalEntry.best_move}` : '';
      btn.title = `${meta.label} (${sign}${evalEntry.points} очк., потеря ${evalEntry.cp_loss} cp${bestHint})`;
    }
    btn.addEventListener('click', () => this.onSelectNode(node.id));
    return btn;
  }
}
