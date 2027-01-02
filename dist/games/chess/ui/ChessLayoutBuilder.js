export class ChessLayoutBuilder {
    static build(container) {
        const app = document.createElement('div');
        app.className = 'chess-app';
        const controls = document.createElement('div');
        controls.className = 'chess-controls';
        const modeGroup = document.createElement('div');
        modeGroup.className = 'chess-control-group chess-control-group--mode';
        const levelSelect = document.createElement('select');
        levelSelect.className = 'chess-select';
        levelSelect.setAttribute('aria-label', 'Уровень соперника');
        const timeControlSelect = document.createElement('select');
        timeControlSelect.className = 'chess-select';
        timeControlSelect.setAttribute('aria-label', 'Контроль времени');
        const puzzleToggleBtn = this.createActionButton('🧩', 'Задачи', 'Режим тактических задач', 'chess-btn chess-btn-toggle');
        const puzzlePhaseSelect = document.createElement('select');
        puzzlePhaseSelect.className = 'chess-select hidden';
        puzzlePhaseSelect.setAttribute('aria-label', 'Группа задач');
        const puzzleRetryBtn = this.createActionButton('🔄', 'Перерешать', 'Попробовать решить эту же задачу заново', 'chess-btn hidden');
        const puzzleNextBtn = this.createActionButton('➡', 'Далее', 'Следующая задача', 'chess-btn chess-btn-primary hidden');
        const pvpSwitchBtn = this.createActionButton('♟', 'К игроку', 'Переключиться между партией с игроком и компьютером', 'chess-btn chess-btn-toggle hidden');
        const twoPlayersBtn = this.createActionButton('👥', 'Вдвоём', 'Режим игры вдвоём на одном экране', 'chess-btn chess-btn-toggle');
        const colorBtn = this.createActionButton('♔', 'Белые', 'Выбрать цвет фигур');
        modeGroup.append(levelSelect, timeControlSelect, puzzleToggleBtn, puzzlePhaseSelect, puzzleRetryBtn, puzzleNextBtn, pvpSwitchBtn, twoPlayersBtn, colorBtn);
        const actionGroup = document.createElement('div');
        actionGroup.className = 'chess-control-group chess-control-group--actions';
        const analysisBtn = this.createActionButton('🔍', 'Варианты', 'Режим обдумывания вариантов', 'chess-btn chess-btn-toggle');
        const undoBtn = this.createActionButton('↩', '3/3', 'Отменить последний ход');
        const hintBtn = this.createActionButton('💡', '3/3', 'Показать тактическую подсказку');
        const drawBtn = this.createActionButton('🤝', 'Ничья', 'Предложить ничью');
        const resignBtn = this.createActionButton('🏳', 'Сдаться', 'Сдаться в текущей партии', 'chess-btn chess-btn-danger');
        const historyBtn = this.createActionButton('📜', 'История', 'История партий и статистика');
        const newGameBtn = this.createActionButton('➕', 'Новая', 'Начать новую партию', 'chess-btn chess-btn-primary');
        actionGroup.append(analysisBtn, undoBtn, hintBtn, drawBtn, resignBtn, historyBtn, newGameBtn);
        controls.append(modeGroup, actionGroup);
        const hud = document.createElement('div');
        hud.className = 'chess-hud';
        const eloEl = this.createStatBox(hud, 'Рейтинг / Движок');
        const statusEl = this.createStatBox(hud, 'Статус');
        const bestLevelEl = this.createStatBox(hud, 'Прогресс');
        const mainLayout = document.createElement('div');
        mainLayout.className = 'chess-main-layout';
        const boardColumn = document.createElement('div');
        boardColumn.className = 'chess-board-column';
        const topRow = document.createElement('div');
        topRow.className = 'chess-player-row';
        const capturedTop = document.createElement('div');
        capturedTop.className = 'chess-captured-bar';
        const topClock = document.createElement('div');
        topClock.className = 'chess-clock hidden';
        topRow.append(capturedTop, topClock);
        const boardWrap = document.createElement('div');
        boardWrap.className = 'chess-board-wrap';
        const canvas = document.createElement('canvas');
        canvas.className = 'chess-canvas';
        const promoOverlay = this.buildPromotionOverlay();
        const historyModal = this.buildHistoryOverlay();
        const hintToast = this.buildHintToast();
        boardWrap.append(canvas, promoOverlay, historyModal.overlay, hintToast.box);
        const bottomRow = document.createElement('div');
        bottomRow.className = 'chess-player-row';
        const capturedBottom = document.createElement('div');
        capturedBottom.className = 'chess-captured-bar';
        const bottomClock = document.createElement('div');
        bottomClock.className = 'chess-clock hidden';
        bottomRow.append(capturedBottom, bottomClock);
        boardColumn.append(topRow, boardWrap, bottomRow);
        const notationPanel = document.createElement('div');
        notationPanel.className = 'chess-notation-panel';
        const navBar = document.createElement('div');
        navBar.className = 'chess-nav-bar';
        const navFirstBtn = this.createNavButton('|<', 'В начало партии');
        const navPrevBtn = this.createNavButton('<', 'Предыдущий ход');
        const navNextBtn = this.createNavButton('>', 'Следующий ход');
        const navLastBtn = this.createNavButton('>|', 'В конец партии');
        const engineAnalysisBtn = this.createActionButton('📊', 'Анализ', 'Включить анализ позиции Stockfish (Топ-3 линии)', 'chess-nav-btn chess-btn-analysis');
        navBar.append(navFirstBtn, navPrevBtn, navNextBtn, navLastBtn, engineAnalysisBtn);
        const movesList = document.createElement('div');
        movesList.className = 'chess-moves-list';
        const analysisPanel = document.createElement('div');
        analysisPanel.className = 'chess-analysis-panel hidden';
        notationPanel.append(navBar, movesList, analysisPanel);
        mainLayout.append(boardColumn, notationPanel);
        app.append(controls, hud, mainLayout);
        container.appendChild(app);
        return {
            root: app,
            ui: {
                canvas,
                capturedTopElement: capturedTop,
                capturedBottomElement: capturedBottom,
                topClockElement: topClock,
                bottomClockElement: bottomClock,
                levelSelect,
                timeControlSelect,
                puzzleToggleButton: puzzleToggleBtn,
                puzzlePhaseSelect,
                puzzleRetryButton: puzzleRetryBtn,
                puzzleNextButton: puzzleNextBtn,
                pvpSwitchButton: pvpSwitchBtn,
                twoPlayersButton: twoPlayersBtn,
                colorButton: colorBtn,
                analysisButton: analysisBtn,
                engineAnalysisButton: engineAnalysisBtn,
                undoButton: undoBtn,
                hintButton: hintBtn,
                drawButton: drawBtn,
                resignButton: resignBtn,
                historyButton: historyBtn,
                newGameButton: newGameBtn,
                eloElement: eloEl,
                statusElement: statusEl,
                bestLevelElement: bestLevelEl,
                movesListElement: movesList,
                analysisPanelElement: analysisPanel,
                navFirstButton: navFirstBtn,
                navPrevButton: navPrevBtn,
                navNextButton: navNextBtn,
                navLastButton: navLastBtn,
                promotionOverlay: promoOverlay,
                historyOverlay: historyModal.overlay,
                historyListElement: historyModal.list,
                historyCloseButton: historyModal.closeBtn,
                hintToastElement: hintToast.box,
                hintToastTextElement: hintToast.text,
                hintToastCloseButton: hintToast.closeBtn
            }
        };
    }
    static createActionButton(icon, label, title, className = 'chess-btn') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.title = title;
        btn.setAttribute('aria-label', label);
        const iconSpan = document.createElement('span');
        iconSpan.className = 'chess-btn-icon';
        iconSpan.setAttribute('aria-hidden', 'true');
        iconSpan.textContent = icon;
        const labelSpan = document.createElement('span');
        labelSpan.className = 'chess-btn-label';
        labelSpan.textContent = label;
        btn.append(iconSpan, labelSpan);
        return btn;
    }
    static createNavButton(label, title) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chess-nav-btn';
        btn.textContent = label;
        btn.title = title;
        return btn;
    }
    static createStatBox(parent, label) {
        const box = document.createElement('div');
        box.className = 'chess-stat';
        const title = document.createElement('span');
        title.className = 'chess-stat-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'chess-stat-value';
        value.textContent = '—';
        box.append(title, value);
        parent.appendChild(box);
        return value;
    }
    static buildPromotionOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'chess-promo-overlay hidden';
        const card = document.createElement('div');
        card.className = 'chess-promo-card';
        const items = [
            { code: 'q', label: 'Ферзь' },
            { code: 'r', label: 'Ладья' },
            { code: 'b', label: 'Слон' },
            { code: 'n', label: 'Конь' }
        ];
        items.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chess-promo-btn';
            btn.dataset.promo = item.code;
            btn.textContent = item.label;
            card.appendChild(btn);
        });
        overlay.appendChild(card);
        return overlay;
    }
    static buildHistoryOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'chess-history-overlay hidden';
        const card = document.createElement('div');
        card.className = 'chess-history-card';
        const header = document.createElement('div');
        header.className = 'chess-history-header';
        const title = document.createElement('h3');
        title.className = 'chess-history-title';
        title.textContent = 'История партий';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'chess-btn';
        closeBtn.textContent = 'Закрыть';
        header.append(title, closeBtn);
        const list = document.createElement('div');
        list.className = 'chess-history-list';
        card.append(header, list);
        overlay.appendChild(card);
        return { overlay, list, closeBtn };
    }
    static buildHintToast() {
        const box = document.createElement('div');
        box.className = 'chess-hint-toast hidden';
        const header = document.createElement('div');
        header.className = 'chess-hint-toast__header';
        const title = document.createElement('span');
        title.className = 'chess-hint-toast__title';
        title.textContent = '💡 Тактическая подсказка';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'chess-hint-toast__close';
        closeBtn.textContent = '✕';
        header.append(title, closeBtn);
        const text = document.createElement('div');
        text.className = 'chess-hint-toast__text';
        box.append(header, text);
        return { box, text, closeBtn };
    }
}
//# sourceMappingURL=ChessLayoutBuilder.js.map