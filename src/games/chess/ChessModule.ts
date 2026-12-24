import { PortalMusicPlayer } from '../../core/audio/PortalMusicPlayer.js';
import { GameModule, GameRuntimeContext } from '../../portal/core/GameModule.js';
import { GameHelpModal, HelpEntry } from '../../portal/ui/GameHelpModal.js';
import { createMusicMuteButton } from '../../portal/ui/MusicMuteButton.js';
import { ChessGame } from './ChessGame.js';
import { MAX_CHESS_LEVEL } from './core/ChessLevels.js';
import { CHESS_PALETTES } from './core/ChessTheme.js';
import { ChessPieceRenderer } from './renderers/ChessPieceRenderer.js';
import { ChessLayoutBuilder } from './ui/ChessLayoutBuilder.js';

export class ChessModule implements GameModule {
  public readonly id = 'chess';
  public readonly title = 'Шахматы';
  public readonly available = true;
  private game: ChessGame | null = null;
  private helpModal: GameHelpModal | null = null;
  private music: PortalMusicPlayer | null = null;

  public renderIcon(container: HTMLElement): void {
    const canvas = document.createElement('canvas');
    canvas.className = 'game-card-icon-canvas';
    const dpr = window.devicePixelRatio || 1;
    const size = Math.round(128 * dpr);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const palette = CHESS_PALETTES[0];
      const cell = size / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#6e5c4d' : '#352e29';
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }
      }
      const pieceRenderer = new ChessPieceRenderer();
      pieceRenderer.render(
        ctx,
        { color: 'b', type: 'k' },
        cell * 0.54,
        cell * 0.54,
        cell * 0.92,
        palette
      );
      pieceRenderer.render(
        ctx,
        { color: 'w', type: 'n' },
        cell * 1.46,
        cell * 1.46,
        cell * 0.92,
        palette
      );
    }
    container.appendChild(canvas);
  }

  public openPvpMatch(matchId: number): void {
    if (this.game) {
      void this.game.openPvpMatch(matchId);
    }
  }

  public mount(container: HTMLElement, context?: GameRuntimeContext): void {
    const initialUnlocked = Math.min(
      MAX_CHESS_LEVEL,
      Math.max(1, context?.stats?.user.best_level ?? 1)
    );
    const { root, ui } = ChessLayoutBuilder.build(container);
    this.music = new PortalMusicPlayer('dungeon_muted');
    this.music.init();
    this.game = new ChessGame(
      ui,
      initialUnlocked,
      (score: number, unlockedLevel: number, movesCount: number) => {
        if (context) {
          void context
            .onGameOver({ score, level: unlockedLevel, lines: movesCount })
            .then(updated => {
              if (updated && this.game) {
                this.game.setUnlockedLevel(updated.user.best_level);
              }
            });
        }
      }
    );
    this.game.setOnTrackChange(() => {
      void this.music?.playNextTrack(1.0);
    });
    const muteBtn = createMusicMuteButton(this.music);
    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.className = 'game-modal-action-btn';
    infoBtn.title = 'О режиме прокачки';
    infoBtn.setAttribute('aria-label', 'О режиме прокачки');
    infoBtn.textContent = '?';
    this.helpModal = new GameHelpModal(root, 'Шахматы: Прокачка', this.createHelpEntries(), isOpen => {
      this.game?.setPaused(isOpen);
      this.music?.setPaused(isOpen);
      infoBtn.classList.toggle('active', isOpen);
    });
    infoBtn.addEventListener('click', () => {
      if (this.helpModal?.isOpen()) {
        this.helpModal.close();
      } else {
        this.helpModal?.open();
      }
    });
    const extraActions = document.getElementById('game-modal-extra-actions');
    if (extraActions) {
      extraActions.append(muteBtn, infoBtn);
    }
    void this.music.playNextTrack(1.0);
    this.game.bindPvp(context?.pvpService, context?.currentUserId, context?.pendingPvpMatchId);
  }

  public unmount(): void {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    if (this.music) {
      this.music.destroy();
      this.music = null;
    }
    this.helpModal = null;
  }

  private createHelpEntries(): HelpEntry[] {
    const pieceRenderer = new ChessPieceRenderer();
    const palette = CHESS_PALETTES[0];
    return [
      {
        section: 'Система очков и прокачки',
        name: 'Оценка каждого хода',
        stats: '! +25 • Хороший +15 • ?! +5 • ? -5 • ?? -15 (× уровень)',
        description: 'Stockfish оценивает каждый ваш ход в сантипешках. Точные ходы приносят очки даже в сложных партиях, а победа на максимальном уровне открывает следующего соперника.',
        render: (ctx, size) => {
          pieceRenderer.render(
            ctx,
            { color: 'w', type: 'k' },
            size / 2,
            size / 2,
            size * 0.9,
            palette
          );
        }
      },
      {
        section: 'Режим обдумывания и запись ходов',
        name: 'Анализ вариантов и история',
        stats: 'Ввод нотации с клавиатуры • Клик по ходу • Автосохранение',
        description: 'Ходы можно вводить в стандартной нотации (e4, Nf3, Bc3, O-O). Каждый ход сохраняется в базу, а недоигранная партия восстанавливается при открытии.',
        render: (ctx, size) => {
          pieceRenderer.render(
            ctx,
            { color: 'b', type: 'q' },
            size / 2,
            size / 2,
            size * 0.9,
            palette
          );
        }
      }
    ];
  }
}
