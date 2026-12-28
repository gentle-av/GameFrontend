import { BaseGameModule } from '../../portal/core/BaseGameModule.js';
import { GameHelpModal } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { GoRules } from './core/GoRules.js';
import { GoGame } from './GoGame.js';
import { GoBoardRenderer } from './renderers/GoBoardRenderer.js';
export class GoModule extends BaseGameModule {
    constructor() {
        super(...arguments);
        this.id = 'go';
        this.title = 'Го';
        this.game = null;
        this.helpModal = null;
    }
    renderIcon(container) {
        const canvas = document.createElement('canvas');
        canvas.className = 'game-card-icon-canvas';
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const size = Math.round(128 * dpr);
        canvas.width = size;
        canvas.height = size;
        container.appendChild(canvas);
        const previewRules = new GoRules(9);
        previewRules.playAt(2, 2);
        previewRules.playAt(6, 2);
        previewRules.playAt(6, 6);
        previewRules.playAt(2, 6);
        previewRules.playAt(4, 4);
        const renderer = new GoBoardRenderer(canvas, false);
        renderer.render(previewRules, null, false, null);
    }
    mount(container, context) {
        const ui = this.buildLayout(container);
        this.music = this.createMusicPlayer();
        this.music.init();
        this.game = new GoGame(ui, (score, level, movesCount) => {
            if (context) {
                void context.onGameOver({ score, level, lines: movesCount });
            }
        }, () => {
            void this.music?.playNextTrack(1.0);
        });
        const muteBtn = createMusicMuteButton(this.music);
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'game-modal-action-btn';
        infoBtn.title = 'Правила игры Го';
        infoBtn.setAttribute('aria-label', 'Правила игры Го');
        infoBtn.textContent = '?';
        const root = container.querySelector('.go-app') ?? container;
        this.helpModal = new GameHelpModal(root, 'Правила: Го', this.createHelpEntries(), isOpen => {
            this.game?.setPaused(isOpen);
            this.music?.setPaused(isOpen);
            infoBtn.classList.toggle('active', isOpen);
        });
        infoBtn.addEventListener('click', () => {
            if (this.helpModal?.isOpen()) {
                this.helpModal.close();
            }
            else {
                this.helpModal?.open();
            }
        });
        const extraActions = document.getElementById('game-modal-extra-actions');
        if (extraActions) {
            extraActions.append(muteBtn, infoBtn);
        }
        this.game.startNewMatch();
    }
    unmount() {
        if (this.game) {
            this.game.destroy();
            this.game = null;
        }
        super.unmount();
        this.helpModal = null;
    }
    buildHintToast() {
        const box = document.createElement('div');
        box.className = 'go-hint-toast hidden';
        const header = document.createElement('div');
        header.className = 'go-hint-toast__header';
        const title = document.createElement('span');
        title.className = 'go-hint-toast__title';
        title.textContent = '💡 Подсказка GNU Go';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'go-hint-toast__close';
        closeBtn.textContent = '✕';
        header.append(title, closeBtn);
        const text = document.createElement('div');
        text.className = 'go-hint-toast__text';
        box.append(header, text);
        return { box, text, closeBtn };
    }
    buildLayout(container) {
        const app = document.createElement('div');
        app.className = 'go-app';
        const controls = document.createElement('div');
        controls.className = 'go-controls';
        const sizeSelect = document.createElement('select');
        sizeSelect.className = 'go-select';
        sizeSelect.setAttribute('aria-label', 'Размер доски');
        [
            { value: '9', label: 'Доска 9×9' },
            { value: '13', label: 'Доска 13×13' },
            { value: '19', label: 'Доска 19×19' }
        ].forEach(optData => {
            const opt = document.createElement('option');
            opt.value = optData.value;
            opt.textContent = optData.label;
            sizeSelect.appendChild(opt);
        });
        const levelSelect = document.createElement('select');
        levelSelect.className = 'go-select';
        levelSelect.setAttribute('aria-label', 'Режим и уровень');
        const twoOpt = document.createElement('option');
        twoOpt.value = '0';
        twoOpt.textContent = '👥 Вдвоём';
        levelSelect.appendChild(twoOpt);
        for (let lvl = 1; lvl <= 10; lvl++) {
            const opt = document.createElement('option');
            opt.value = lvl.toString();
            opt.textContent = `GNU Go • Ур. ${lvl}`;
            if (lvl === 3) {
                opt.selected = true;
            }
            levelSelect.appendChild(opt);
        }
        const colorButton = this.createButton('⚫ Чёрные', 'Выбрать цвет камней');
        const passButton = this.createButton('Пас', 'Пропустить ход');
        const hintButton = this.createButton('💡 3/3', 'Подсказка GNU Go');
        const resignButton = this.createButton('Сдаться', 'Сдать партию', 'go-btn go-btn-danger');
        const historyButton = this.createButton('📜 История', 'История сыгранных партий');
        const newGameButton = this.createButton('Новая', 'Начать новую партию', 'go-btn go-btn-primary');
        controls.append(sizeSelect, levelSelect, colorButton, passButton, hintButton, resignButton, historyButton, newGameButton);
        const hud = document.createElement('div');
        hud.className = 'go-hud';
        const blackCapturesElement = this.createStatBox(hud, 'Пленники ⚫');
        const statusElement = this.createStatBox(hud, 'Статус');
        const whiteCapturesElement = this.createStatBox(hud, 'Пленники ⚪ (коми 6.5)');
        const mainLayout = document.createElement('div');
        mainLayout.className = 'go-main-layout';
        const boardWrap = document.createElement('div');
        boardWrap.className = 'go-board-wrap';
        const canvas = document.createElement('canvas');
        canvas.className = 'go-canvas';
        const hintToast = this.buildHintToast();
        boardWrap.append(canvas, hintToast.box);
        const sidePanel = document.createElement('div');
        sidePanel.className = 'go-moves-panel';
        const sideHeader = document.createElement('div');
        sideHeader.className = 'go-moves-header';
        const sideTitle = document.createElement('div');
        sideTitle.className = 'go-moves-title';
        sideTitle.textContent = 'Ходы (GTP)';
        const navBar = document.createElement('div');
        navBar.className = 'go-nav-bar';
        const navFirstButton = this.createNavButton('|<', 'В начало партии');
        const navPrevButton = this.createNavButton('<', 'Предыдущий ход');
        const navNextButton = this.createNavButton('>', 'Следующий ход');
        const navLastButton = this.createNavButton('>|', 'В конец партии');
        navBar.append(navFirstButton, navPrevButton, navNextButton, navLastButton);
        sideHeader.append(sideTitle, navBar);
        const movesListElement = document.createElement('div');
        movesListElement.className = 'go-moves-list';
        sidePanel.append(sideHeader, movesListElement);
        mainLayout.append(boardWrap, sidePanel);
        app.append(controls, hud, mainLayout);
        container.appendChild(app);
        return {
            rootElement: app,
            canvas,
            sizeSelect,
            levelSelect,
            colorButton,
            passButton,
            hintButton,
            resignButton,
            historyButton,
            newGameButton,
            navFirstButton,
            navPrevButton,
            navNextButton,
            navLastButton,
            hintToastElement: hintToast.box,
            hintToastTextElement: hintToast.text,
            hintToastCloseButton: hintToast.closeBtn,
            statusElement,
            blackCapturesElement,
            whiteCapturesElement,
            movesListElement
        };
    }
    createNavButton(label, title) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'go-nav-btn';
        btn.textContent = label;
        btn.title = title;
        return btn;
    }
    createButton(label, title, className = 'go-btn') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.textContent = label;
        btn.title = title;
        return btn;
    }
    createStatBox(parent, label) {
        const box = document.createElement('div');
        box.className = 'go-stat';
        const title = document.createElement('span');
        title.className = 'go-stat-label';
        title.textContent = label;
        const value = document.createElement('strong');
        value.className = 'go-stat-value';
        value.textContent = '0';
        box.append(title, value);
        parent.appendChild(box);
        return value;
    }
    createHelpEntries() {
        return [
            {
                section: 'Основы игры Го',
                name: 'Цель игры и территория',
                stats: 'Чёрные ходят первыми • Коми белых +6.5 очков',
                description: 'Игроки по очереди ставят камни на пересечения линий. Цель — окружить своими камнями больше свободных пунктов территории и захватить больше камней соперника.'
            },
            {
                name: 'Дыхания (дамэ) и захват',
                stats: '0 дыханий = снятие группы с доски',
                description: 'Свободные соседние по вертикали и горизонтали пункты группы камней — это её дыхания. Когда последний свободный пункт группы перекрыт соперником, камни снимаются как пленники.'
            },
            {
                name: 'Запрет самоубийства и правило Ко',
                stats: 'Нельзя повторять предыдущую позицию',
                description: 'Нельзя ставить камень в пункт без дыханий, если этот ход не захватывает камни соперника. Правило Ко запрещает немедленно отыгрывать одиночный камень обратно.'
            },
            {
                name: 'Завершение партии',
                stats: 'Два последовательных паса -> подсчёт очков',
                description: 'Когда выгодных ходов не осталось, игроки нажимают «Пас». После двух пасов подряд GNU Go автоматически подсчитывает территорию, пленников и коми.'
            }
        ];
    }
}
//# sourceMappingURL=GoModule.js.map