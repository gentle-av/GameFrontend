export class ChessPvpBanner {
    constructor(pvpService, onOpenMatch) {
        this.dismissedChallenges = new Set();
        this.pvpService = pvpService;
        this.onOpenMatch = onOpenMatch;
        this.container = document.createElement('div');
        this.container.className = 'chess-pvp-toasts';
        document.body.appendChild(this.container);
        this.pvpService.subscribe(state => this.renderChallenges(state.incoming));
        this.pvpService.onOpponentMove(match => this.showMoveToast(match));
        this.pvpService.onMatchStarted(match => this.showAcceptedToast(match));
        this.pvpService.onMatchFinished((match, myUserId) => this.showFinishedToast(match, myUserId));
    }
    showFinishedToast(match, myUserId) {
        const myColor = match.white_user_id === myUserId ? 'w' : 'b';
        const opponentName = myColor === 'w' ? match.black_username : match.white_username;
        const card = document.createElement('div');
        card.className = 'chess-pvp-toast';
        const text = document.createElement('div');
        text.className = 'chess-pvp-toast__text';
        if (match.winner_color === 'DRAW') {
            text.textContent = `🤝 Партия с ${opponentName} завершилась ничьей`;
        }
        else if (match.winner_color === myColor) {
            text.textContent = `🏆 Вы победили в партии против ${opponentName}!`;
        }
        else {
            text.textContent = `🏳 Партия с ${opponentName} завершена: поражение`;
        }
        const actions = document.createElement('div');
        actions.className = 'chess-pvp-toast__actions';
        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'chess-btn';
        hideBtn.textContent = 'Понятно';
        hideBtn.addEventListener('click', () => card.remove());
        actions.appendChild(hideBtn);
        card.append(text, actions);
        this.container.appendChild(card);
        window.setTimeout(() => {
            if (card.isConnected) {
                card.remove();
            }
        }, 8000);
    }
    showAcceptedToast(match) {
        const card = document.createElement('div');
        card.className = 'chess-pvp-toast';
        const text = document.createElement('div');
        text.className = 'chess-pvp-toast__text';
        text.textContent = `⚔ Партия началась: ${match.white_username} (Белые) vs ${match.black_username} (Чёрные)`;
        const actions = document.createElement('div');
        actions.className = 'chess-pvp-toast__actions';
        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'chess-btn chess-btn-primary';
        goBtn.textContent = 'К доске';
        goBtn.addEventListener('click', () => {
            card.remove();
            this.onOpenMatch(match.id);
        });
        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'chess-btn';
        hideBtn.textContent = '✕';
        hideBtn.addEventListener('click', () => card.remove());
        actions.append(goBtn, hideBtn);
        card.append(text, actions);
        this.container.appendChild(card);
    }
    renderChallenges(incoming) {
        this.container.querySelectorAll('[data-challenge-id]').forEach(el => {
            const id = Number(el.dataset.challengeId);
            if (!incoming.some(c => c.id === id)) {
                el.remove();
            }
        });
        for (const ch of incoming) {
            if (this.dismissedChallenges.has(ch.id)) {
                continue;
            }
            if (this.container.querySelector(`[data-challenge-id="${ch.id}"]`)) {
                continue;
            }
            const card = document.createElement('div');
            card.className = 'chess-pvp-toast';
            card.dataset.challengeId = ch.id.toString();
            const text = document.createElement('div');
            text.className = 'chess-pvp-toast__text';
            const colorLabel = ch.challenger_color === 'w' ? 'чёрными' : 'белыми';
            text.textContent = `⚔ ${ch.from_username} вызывает вас в шахматы (${colorLabel})`;
            const actions = document.createElement('div');
            actions.className = 'chess-pvp-toast__actions';
            const acceptBtn = document.createElement('button');
            acceptBtn.type = 'button';
            acceptBtn.className = 'chess-btn chess-btn-primary';
            acceptBtn.textContent = 'Принять';
            acceptBtn.addEventListener('click', () => {
                void this.pvpService.respondChallenge(ch.id, true).then(match => {
                    card.remove();
                    if (match) {
                        this.onOpenMatch(match.id);
                    }
                });
            });
            const declineBtn = document.createElement('button');
            declineBtn.type = 'button';
            declineBtn.className = 'chess-btn chess-btn-danger';
            declineBtn.textContent = 'Отказаться';
            declineBtn.addEventListener('click', () => {
                this.dismissedChallenges.add(ch.id);
                card.remove();
                void this.pvpService.respondChallenge(ch.id, false);
            });
            actions.append(acceptBtn, declineBtn);
            card.append(text, actions);
            this.container.appendChild(card);
        }
    }
    showMoveToast(match) {
        const existing = this.container.querySelector(`[data-move-match="${match.id}"]`);
        if (existing) {
            existing.remove();
        }
        const opponentName = match.turn === 'w' ? match.black_username : match.white_username;
        const sanTokens = match.san_moves.trim().split(/\s+/).filter(Boolean);
        const lastSan = sanTokens[sanTokens.length - 1] ?? '';
        const card = document.createElement('div');
        card.className = 'chess-pvp-toast chess-pvp-toast--move';
        card.dataset.moveMatch = match.id.toString();
        const text = document.createElement('div');
        text.className = 'chess-pvp-toast__text';
        text.textContent = `♟ Новый ход от ${opponentName}${lastSan ? `: ${lastSan}` : ''}`;
        const actions = document.createElement('div');
        actions.className = 'chess-pvp-toast__actions';
        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'chess-btn chess-btn-primary';
        goBtn.textContent = 'К доске';
        goBtn.addEventListener('click', () => {
            card.remove();
            this.onOpenMatch(match.id);
        });
        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'chess-btn';
        hideBtn.textContent = '✕';
        hideBtn.addEventListener('click', () => card.remove());
        actions.append(goBtn, hideBtn);
        card.append(text, actions);
        this.container.appendChild(card);
        window.setTimeout(() => {
            if (card.isConnected) {
                card.remove();
            }
        }, 7000);
    }
}
//# sourceMappingURL=ChessPvpBanner.js.map