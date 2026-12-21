export class LeaderboardTable {
    static render(entries, gameId, currentUsername) {
        if (entries.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = 'Пока нет записей в таблице лидеров';
            return empty;
        }
        const table = document.createElement('table');
        table.className = 'stats-table';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const thRank = document.createElement('th');
        thRank.textContent = '#';
        const thUser = document.createElement('th');
        thUser.textContent = 'Игрок';
        const thScore = document.createElement('th');
        thScore.className = 'stats-num';
        thScore.textContent = 'Счёт';
        const thLevel = document.createElement('th');
        thLevel.className = 'stats-num';
        thLevel.textContent = gameId === 'dungeon' ? 'Этаж' : 'Уровень';
        headRow.append(thRank, thUser, thScore, thLevel);
        thead.appendChild(headRow);
        const tbody = document.createElement('tbody');
        entries.forEach((entry, index) => {
            const tr = document.createElement('tr');
            if (entry.username === currentUsername) {
                tr.className = 'stats-row-me';
            }
            const tdRank = document.createElement('td');
            tdRank.textContent = (index + 1).toString();
            const tdUser = document.createElement('td');
            tdUser.textContent = entry.username;
            const tdScore = document.createElement('td');
            tdScore.className = 'stats-num';
            tdScore.textContent = entry.score.toString();
            const tdLevel = document.createElement('td');
            tdLevel.className = 'stats-num';
            tdLevel.textContent = entry.level.toString();
            tr.append(tdRank, tdUser, tdScore, tdLevel);
            tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        return table;
    }
}
//# sourceMappingURL=LeaderboardTable.js.map