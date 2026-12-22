export class EnemyAiController {
    constructor(vision) {
        this.vision = vision;
    }
    processTurns(ctx, now) {
        let attacksThisTurn = 0;
        const maxAttacksPerTurn = 2;
        for (const enemy of ctx.enemies) {
            if (ctx.isPlayerDead()) {
                break;
            }
            if (ctx.visibility[enemy.y][enemy.x] !== 'VISIBLE') {
                if (enemy.kind === 'SLIME' && Math.random() < 0.35) {
                    this.moveRandomly(enemy, ctx);
                }
                continue;
            }
            const dist = Math.hypot(ctx.player.x - enemy.x, ctx.player.y - enemy.y);
            const manhattan = Math.abs(ctx.player.x - enemy.x) + Math.abs(ctx.player.y - enemy.y);
            if (enemy.kind === 'MAGE') {
                if (this.processMageTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, ctx, now)) {
                    attacksThisTurn += 1;
                }
                continue;
            }
            if (enemy.kind === 'GHOST') {
                if (this.processGhostTurn(enemy, manhattan, dist, attacksThisTurn < maxAttacksPerTurn, ctx, now)) {
                    attacksThisTurn += 1;
                }
                continue;
            }
            if (manhattan === 1) {
                if (attacksThisTurn < maxAttacksPerTurn) {
                    enemy.lungeX = (ctx.player.x - enemy.x) * 0.42;
                    enemy.lungeY = (ctx.player.y - enemy.y) * 0.42;
                    ctx.onDamagePlayer(enemy.atk, now);
                    attacksThisTurn += 1;
                }
                continue;
            }
            const aggroRange = enemy.kind === 'SLIME' ? 3.5 : enemy.kind === 'BOSS' ? 5.2 : 4.4;
            if (dist <= aggroRange &&
                this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, ctx.player.x, ctx.player.y)) {
                this.moveTowardPlayer(enemy, false, ctx);
            }
            else if (enemy.kind === 'SLIME' && Math.random() < 0.4) {
                this.moveRandomly(enemy, ctx);
            }
        }
    }
    processMageTurn(enemy, manhattan, dist, canAttack, ctx, now) {
        const aligned = enemy.x === ctx.player.x || enemy.y === ctx.player.y;
        const hasSight = this.vision.hasLineOfSight(ctx.tiles, enemy.x, enemy.y, ctx.player.x, ctx.player.y);
        const clearShot = aligned &&
            hasSight &&
            this.isProjectilePathClear(enemy.x, enemy.y, ctx.player.x, ctx.player.y, ctx.enemies);
        if (clearShot && manhattan >= 2 && manhattan <= 3) {
            if (!canAttack) {
                return false;
            }
            ctx.onSpawnProjectile({
                fromX: enemy.x,
                fromY: enemy.y,
                toX: ctx.player.x,
                toY: ctx.player.y,
                color: '#d3869b',
                startTime: now,
                durationMs: 220
            });
            ctx.onDamagePlayer(enemy.atk, now);
            return true;
        }
        if (manhattan === 1) {
            const retreatDirs = [
                { x: Math.sign(enemy.x - ctx.player.x), y: Math.sign(enemy.y - ctx.player.y) },
                { x: 0, y: 1 },
                { x: 0, y: -1 },
                { x: 1, y: 0 },
                { x: -1, y: 0 }
            ];
            for (const dir of retreatDirs) {
                if (dir.x === 0 && dir.y === 0) {
                    continue;
                }
                const rx = enemy.x + dir.x;
                const ry = enemy.y + dir.y;
                const newDist = Math.abs(rx - ctx.player.x) + Math.abs(ry - ctx.player.y);
                if (newDist > 1 && this.canOccupy(rx, ry, false, ctx)) {
                    enemy.x = rx;
                    enemy.y = ry;
                    return false;
                }
            }
            if (!canAttack) {
                return false;
            }
            enemy.lungeX = (ctx.player.x - enemy.x) * 0.35;
            enemy.lungeY = (ctx.player.y - enemy.y) * 0.35;
            ctx.onDamagePlayer(Math.max(1, enemy.atk - 1), now);
            return true;
        }
        if (dist <= 4.3 && hasSight) {
            this.moveTowardPlayer(enemy, false, ctx);
        }
        return false;
    }
    processGhostTurn(enemy, manhattan, dist, canAttack, ctx, now) {
        const insideWall = ctx.tiles[enemy.y][enemy.x] === 'WALL';
        if (manhattan === 1 && !insideWall) {
            if (!canAttack) {
                return false;
            }
            enemy.lungeX = (ctx.player.x - enemy.x) * 0.44;
            enemy.lungeY = (ctx.player.y - enemy.y) * 0.44;
            ctx.onDamagePlayer(enemy.atk, now);
            return true;
        }
        if (dist <= 4.1) {
            this.moveTowardPlayer(enemy, true, ctx);
        }
        return false;
    }
    isProjectilePathClear(x0, y0, x1, y1, enemies) {
        const stepX = Math.sign(x1 - x0);
        const stepY = Math.sign(y1 - y0);
        let cx = x0 + stepX;
        let cy = y0 + stepY;
        while (cx !== x1 || cy !== y1) {
            if (enemies.some(other => other.x === cx && other.y === cy)) {
                return false;
            }
            cx += stepX;
            cy += stepY;
        }
        return true;
    }
    moveTowardPlayer(enemy, phaseWalls, ctx) {
        const dx = ctx.player.x - enemy.x;
        const dy = ctx.player.y - enemy.y;
        const candidates = Math.abs(dx) >= Math.abs(dy)
            ? [
                { x: enemy.x + Math.sign(dx), y: enemy.y },
                { x: enemy.x, y: enemy.y + Math.sign(dy) }
            ]
            : [
                { x: enemy.x, y: enemy.y + Math.sign(dy) },
                { x: enemy.x + Math.sign(dx), y: enemy.y }
            ];
        for (const step of candidates) {
            if (step.x === enemy.x && step.y === enemy.y) {
                continue;
            }
            if (this.canOccupy(step.x, step.y, phaseWalls, ctx)) {
                enemy.x = step.x;
                enemy.y = step.y;
                return;
            }
        }
    }
    moveRandomly(enemy, ctx) {
        const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        const nx = enemy.x + dir.x;
        const ny = enemy.y + dir.y;
        if (this.canOccupy(nx, ny, false, ctx)) {
            enemy.x = nx;
            enemy.y = ny;
        }
    }
    canOccupy(x, y, phaseWalls, ctx) {
        const rows = ctx.tiles.length;
        const cols = ctx.tiles[0]?.length ?? 0;
        if (x <= 0 || x >= cols - 1 || y <= 0 || y >= rows - 1) {
            return false;
        }
        if (!phaseWalls && ctx.tiles[y][x] !== 'FLOOR') {
            return false;
        }
        if (!phaseWalls && ctx.crates.some(crate => crate.x === x && crate.y === y)) {
            return false;
        }
        if (ctx.player.x === x && ctx.player.y === y) {
            return false;
        }
        if (ctx.exitPos.x === x && ctx.exitPos.y === y) {
            return false;
        }
        return !ctx.enemies.some(other => other.x === x && other.y === y);
    }
}
//# sourceMappingURL=EnemyAiController.js.map