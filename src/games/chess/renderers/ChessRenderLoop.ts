import { ChessAnalysisController } from '../controllers/ChessAnalysisController.js';
import { ChessMoveScorer } from '../controllers/ChessMoveScorer.js';
import { ChessBoardOrientation } from '../core/ChessBoardOrientation.js';
import { ChessBoardSelection } from '../core/ChessBoardSelection.js';
import { ChessRules } from '../core/ChessRules.js';
import { ChessSessionNavigator } from '../core/ChessSessionNavigator.js';
import { ChessPalette } from '../core/ChessTheme.js';
import { ChessMove } from '../core/Types.js';
import { ChessBoardAnimator } from './ChessBoardAnimator.js';
import { ChessBoardRenderer } from './ChessBoardRenderer.js';
import { ChessBannerState } from './ChessGameOverOverlay.js';

export interface RenderLoopStateProvider {
  rules: ChessRules;
  selection: ChessBoardSelection;
  navigator: ChessSessionNavigator;
  scorer: ChessMoveScorer;
  animator: ChessBoardAnimator;
  orientation: ChessBoardOrientation;
  analysis: ChessAnalysisController;
  getLastMove: () => ChessMove | null;
  getPalette: () => ChessPalette;
  getGameOverBanner: () => ChessBannerState | null;
  onTick?: (now: number) => void;
}

export class ChessRenderLoop {
  private renderer: ChessBoardRenderer;
  private rafId: number | null = null;

  constructor(renderer: ChessBoardRenderer) {
    this.renderer = renderer;
  }

  public start(provider: RenderLoopStateProvider): void {
    this.stop();
    const tick = (now: number): void => {
      provider.onTick?.(now);
      this.renderer.render(
        provider.rules,
        provider.selection.getSelectedSquare(),
        provider.selection.getLegalMoves(),
        provider.getLastMove(),
        provider.analysis.getCurrentHighlightedQuality(provider.navigator, provider.scorer),
        provider.animator.getAnimation(),
        provider.orientation.isFlipped(),
        provider.getPalette(),
        provider.analysis.getHintArrows(),
        provider.navigator.isAnalysisOrReplay(),
        provider.getGameOverBanner(),
        now
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
