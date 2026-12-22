import { ChessRules } from './ChessRules.js';
const PIECE_VALUES = {
    p: 1,
    n: 3,
    b: 3,
    r: 5,
    q: 9,
    k: 100
};
export class ChessHintAdvisor {
    buildAdvice(rules, bestUci) {
        const trimmed = bestUci.trim();
        const parsed = rules.parseUciToSquares(trimmed);
        if (!parsed) {
            return 'Поищите ход, усиливающий активность ваших фигур и контроль над центром.';
        }
        const side = rules.getTurn();
        const opponent = side === 'w' ? 'b' : 'w';
        const movingPiece = rules.getPiece(parsed.from.file, parsed.from.rank);
        const legalMoves = rules.getLegalMovesForSquare(parsed.from.file, parsed.from.rank);
        const matchedMove = legalMoves.find(m => m.to.file === parsed.to.file &&
            m.to.rank === parsed.to.rank &&
            (m.promotion ?? undefined) === (trimmed[4]?.toLowerCase() ?? undefined));
        if (!movingPiece || !matchedMove) {
            return 'Обратите внимание на незащищённые цели соперника и безопасность своего короля.';
        }
        const clone = this.cloneRules(rules);
        const wasInCheck = clone.isInCheck(side);
        clone.makeUciMove(trimmed);
        const outcome = clone.getOutcome();
        if (outcome.status === 'CHECKMATE') {
            return 'В позиции есть форсированный мат в 1 ход — найдите решающий шах!';
        }
        const givesCheck = clone.isInCheck(opponent);
        const attackedPieces = this.findAttackedEnemyPieces(clone, parsed.to.file, parsed.to.rank, opponent);
        const valuableTargets = attackedPieces.filter(p => p.type !== 'p' && p.type !== 'k');
        if (matchedMove.promotion) {
            return 'Время провести пешку до последней горизонтали и превратить её в сильную фигуру.';
        }
        if (matchedMove.isCastleKing || matchedMove.isCastleQueen) {
            return 'Уведите короля в безопасное укрытие и подключите ладью к игре.';
        }
        if (wasInCheck) {
            if (matchedMove.captured) {
                return 'Защититесь от шаха с одновременным взятием атакующей или незащищённой цели.';
            }
            return 'Ваш король под шахом: перекройте линию атаки, заберите атакующую фигуру или отступите королём.';
        }
        if (givesCheck && valuableTargets.length > 0) {
            return 'Поищите двойной удар: можно объявить шах королю и одновременно создать угрозу фигуре соперника.';
        }
        if (valuableTargets.length >= 2) {
            return 'Есть возможность сделать вилку: одним ходом нападите сразу на две фигуры соперника.';
        }
        if (matchedMove.captured) {
            const cap = matchedMove.captured;
            const myVal = PIECE_VALUES[movingPiece.type];
            const capVal = PIECE_VALUES[cap.type];
            if (capVal > myVal) {
                return 'Обратите внимание на выгодный размен: можно забрать более ценную цель.';
            }
            if (cap.type !== 'p') {
                return 'У соперника есть фигура под боем — поищите выгодное взятие.';
            }
            return 'Обратите внимание на незащищённую пешку соперника, которую можно забрать.';
        }
        if (givesCheck) {
            return 'Поищите активный шах, который заставит короля соперника потерять координацию.';
        }
        if (valuableTargets.length === 1) {
            return 'Создайте прямую угрозу одной из фигур соперника и перехватите инициативу.';
        }
        const homeRank = side === 'w' ? 0 : 7;
        if ((movingPiece.type === 'n' || movingPiece.type === 'b') && parsed.from.rank === homeRank) {
            return 'Выведите в бой неразвитую лёгкую фигуру ближе к центру доски.';
        }
        if (movingPiece.type === 'p' && (parsed.to.file === 3 || parsed.to.file === 4)) {
            return 'Захватите пространство в центре пешечным продвижением и откройте линии.';
        }
        if (movingPiece.type === 'r' && (parsed.to.file === 3 || parsed.to.file === 4)) {
            return 'Займите открытую или центральную вертикаль, чтобы усилить давление.';
        }
        return 'Улучшите координацию армии: переведите одну из фигур на более активную позицию.';
    }
    cloneRules(source) {
        const copy = new ChessRules();
        copy.loadFromUciList(source.getUciHistory());
        return copy;
    }
    findAttackedEnemyPieces(rulesAfterMove, fromFile, fromRank, enemyColor) {
        const targets = [];
        const probe = this.cloneRules(rulesAfterMove);
        const pseudo = probe.getAllLegalMoves(enemyColor === 'w' ? 'b' : 'w');
        for (const m of pseudo) {
            if (m.from.file === fromFile && m.from.rank === fromRank && m.captured) {
                targets.push(m.captured);
            }
        }
        return targets;
    }
}
//# sourceMappingURL=ChessHintAdvisor.js.map