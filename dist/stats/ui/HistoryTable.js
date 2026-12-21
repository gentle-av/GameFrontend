export class HistoryTable {
    static render(history) {
        if (history.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = 'История партий пока пуста';
            return empty;
        }
        const table = document.createElement('table');
        table.className = 'stats-table';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const thGame = document.createElement('th');
        thGame.textContent = 'Игра';
        const thScore = document.createElement('th');
        thScore.className = 'stats-num';
        thScore.textContent = 'Счёт';
        const thLevel = document.createElement('th');
        thLevel.className = 'stats-num';
        thLevel.textContent = 'Ур. / Этаж';
        const thDate = document.createElement('th');
        thDate.className = 'stats-num';
        thDate.textContent = 'Дата';
        headRow.append(thGame, thScore, thLevel, thDate);
        thead.appendChild(headRow);
        const tbody = document.createElement('tbody');
        history.forEach(item => {
            const tr = document.createElement('tr');
            const tdGame = document.createElement('td');
            tdGame.textContent = item.title;
            const tdScore = document.createElement('td');
            tdScore.className = 'stats-num';
            tdScore.textContent = item.score.toString();
            const tdLevel = document.createElement('td');
            tdLevel.className = 'stats-num';
            tdLevel.textContent =
                item.game_id === 'tetris' && item.lines > 0
                    ? `${item.level} (${item.lines} л.)`
                    : item.level.toString();
            const tdDate = document.createElement('td');
            tdDate.className = 'stats-num stats-date';
            tdDate.textContent = this.formatPlayedAt(item.played_at);
            tr.append(tdGame, tdScore, tdLevel, tdDate);
            tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        return table;
    }
    static formatPlayedAt(raw) {
        const parts = raw.split(' ');
        if (parts.length !== 2) {
            return raw;
        }
        const dateParts = parts[0].split('-');
        const timeParts = parts[1].split(':');
        if (dateParts.length !== 3 || timeParts.length < 2) {
            return raw;
        }
        return `${dateParts[2]}.${dateParts[1]} ${timeParts[0]}:${timeParts[1]}`;
    }
}
//# sourceMappingURL=HistoryTable.js.map