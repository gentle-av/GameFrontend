export class MoveTree {
    constructor() {
        this.rootNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
        this.nodeMap = new Map();
        this.preferredChildMap = new Map();
        this.currentNodeId = 'root';
        this.nextNodeSeq = 1;
        this.reset();
    }
    reset() {
        this.rootNode = { id: 'root', parentId: null, uci: '', san: '', children: [] };
        this.nodeMap.clear();
        this.nodeMap.set('root', this.rootNode);
        this.preferredChildMap.clear();
        this.currentNodeId = 'root';
        this.nextNodeSeq = 1;
    }
    buildLinear(uciList, sanList) {
        this.reset();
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
    appendOrSelect(uci, san) {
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
    selectNode(targetNodeId) {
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
    getRoot() {
        return this.rootNode;
    }
    getCurrentNodeId() {
        return this.currentNodeId;
    }
    getCurrentNode() {
        return this.nodeMap.get(this.currentNodeId) ?? this.rootNode;
    }
    getParentId() {
        return this.getCurrentNode().parentId;
    }
    getNextChildId() {
        const current = this.getCurrentNode();
        const next = this.getNextChildOnActiveLine(current);
        return next ? next.id : null;
    }
    getEndOfActiveLine() {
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
    isAtEndOfActiveLine() {
        return this.getCurrentNode().children.length === 0;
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
}
//# sourceMappingURL=MoveTree.js.map