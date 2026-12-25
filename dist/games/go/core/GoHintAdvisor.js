export class GoHintAdvisor {
    buildAdvice(rules, recommendedVertex) {
        const upper = recommendedVertex.trim().toUpperCase();
        if (!upper || upper === 'PASS' || upper === 'RESIGN') {
            return {
                vertex: 'PASS',
                point: null,
                text: 'Территория на доске уже поделена, выгодных ходов не осталось — лучше сделать Пас.'
            };
        }
        const pt = rules.vertexToPoint(upper);
        if (!pt) {
            return {
                vertex: upper,
                point: null,
                text: `Обратите внимание на пересечение ${upper} — это ключевой пункт для развития.`
            };
        }
        const side = rules.getTurn();
        const opponent = side === 'black' ? 'white' : 'black';
        const size = rules.getSize();
        const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1]
        ];
        let adjacentEnemy = 0;
        let adjacentFriendly = 0;
        for (const [dx, dy] of dirs) {
            const stone = rules.getStone(pt.x + dx, pt.y + dy);
            if (stone === opponent) {
                adjacentEnemy += 1;
            }
            else if (stone === side) {
                adjacentFriendly += 1;
            }
        }
        const edgeDistX = Math.min(pt.x, size - 1 - pt.x);
        const edgeDistY = Math.min(pt.y, size - 1 - pt.y);
        const minEdge = Math.min(edgeDistX, edgeDistY);
        const maxEdge = Math.max(edgeDistX, edgeDistY);
        const historyLen = rules.getHistory().length;
        if (adjacentEnemy >= 2) {
            return {
                vertex: upper,
                point: pt,
                text: `Сыграйте в ${upper}, чтобы разрезать камни соперника, сократить их дыхания и перехватить инициативу.`
            };
        }
        if (adjacentEnemy === 1 && adjacentFriendly >= 1) {
            return {
                vertex: upper,
                point: pt,
                text: `Ход в ${upper} укрепит вашу группу и одновременно окажет давление на соседний камень соперника.`
            };
        }
        if (historyLen < size * 1.5 && minEdge >= 2 && minEdge <= 3 && maxEdge <= 4) {
            return {
                vertex: upper,
                point: pt,
                text: `В дебюте стоит занять угол или сторону в пункте ${upper} для построения прочной базы и будущего влияния.`
            };
        }
        if (minEdge <= 1) {
            return {
                vertex: upper,
                point: pt,
                text: `Обратите внимание на край доски (${upper}): этот ход закроет границу вашей территории или не даст сопернику вторгнуться.`
            };
        }
        if (adjacentFriendly >= 1) {
            return {
                vertex: upper,
                point: pt,
                text: `Продолжите развитие своей формы через ${upper}, расширяя зону влияния в центре.`
            };
        }
        return {
            vertex: upper,
            point: pt,
            text: `Займите ключевое пересечение ${upper} — это самый ценный пункт на доске в текущей позиции.`
        };
    }
}
//# sourceMappingURL=GoHintAdvisor.js.map