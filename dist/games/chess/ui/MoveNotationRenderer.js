export class MoveNotationRenderer {
    constructor(container, onSelectNode) {
        this.container = container;
        this.onSelectNode = onSelectNode;
    }
    render(rootNode, currentNodeId) {
        this.container.innerHTML = '';
        if (rootNode.children.length === 0) {
            const placeholder = document.createElement('span');
            placeholder.className = 'chess-moves-empty';
            placeholder.textContent = 'Ходы партии появятся здесь...';
            this.container.appendChild(placeholder);
            return;
        }
        this.renderBranch(this.container, rootNode, 0, false, currentNodeId);
        const activeChip = this.container.querySelector('.chess-move-chip.active');
        if (activeChip) {
            activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
    }
    renderBranch(target, startParent, startPlyIndex, isSubVariation, currentNodeId) {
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
            target.appendChild(this.createMoveChip(mainChild, currentNodeId));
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
    renderAlternativeChain(target, firstNode, firstPlyIndex, currentNodeId) {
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
    createMoveChip(node, currentNodeId) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = node.id === currentNodeId ? 'chess-move-chip active' : 'chess-move-chip';
        btn.textContent = node.san;
        btn.addEventListener('click', () => this.onSelectNode(node.id));
        return btn;
    }
}
//# sourceMappingURL=MoveNotationRenderer.js.map