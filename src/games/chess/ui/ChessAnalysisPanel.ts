import { EngineAnalysisLine, MoveEvalEntry, MoveQuality } from '../core/Types.js';

const QUALITY_LABELS: Record<MoveQuality, { glyph: string; css: string }> = {
  BEST: { glyph: '!', css: 'chess-legend-best' },
  GOOD: { glyph: '', css: 'chess-legend-good' },
  INACCURACY: { glyph: '?!', css: 'chess-legend-inaccuracy' },
  MISTAKE: { glyph: '?', css: 'chess-legend-mistake' },
  BLUNDER: { glyph: '??', css: 'chess-legend-blunder' }
};

export class ChessAnalysisPanel {
  private container: HTMLElement;
  private listElement: HTMLElement;
  private legendElement: HTMLElement;
  private onSelectMove: (uciMove: string) => void;

  constructor(container: HTMLElement, onSelectMove: (uciMove: string) => void) {
    this.container = container;
    this.onSelectMove = onSelectMove;
    const header = document.createElement('div');
    header.className = 'chess-analysis-header';
    const title = document.createElement('span');
    title.className = 'chess-analysis-title';
    title.textContent = 'Анализ Stockfish (Топ-3 линии)';
    this.legendElement = document.createElement('span');
    this.legendElement.className = 'chess-analysis-legend';
    header.append(title, this.legendElement);
    this.listElement = document.createElement('div');
    this.listElement.className = 'chess-analysis-lines';
    this.container.append(header, this.listElement);
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle('hidden', !visible);
  }

  public setLoading(
    historySan: string | null,
    playedSan: string | null = null,
    playedEval?: MoveEvalEntry
  ): void {
    this.setVisible(true);
    this.updateLegend(historySan, null, playedSan, playedEval);
    this.listElement.innerHTML = '';
    const msg = document.createElement('div');
    msg.className = 'chess-analysis-empty';
    msg.textContent = 'Stockfish рассчитывает 3 лучшие линии...';
    this.listElement.appendChild(msg);
  }

  public render(
    lines: EngineAnalysisLine[],
    historySan: string | null,
    bestSan: string | null,
    playedSan: string | null = null,
    playedEval?: MoveEvalEntry,
    error?: string
  ): void {
    this.setVisible(true);
    this.updateLegend(historySan, bestSan, playedSan, playedEval);
    this.listElement.innerHTML = '';
    if (error) {
      const errEl = document.createElement('div');
      errEl.className = 'chess-analysis-empty';
      errEl.textContent = error;
      this.listElement.appendChild(errEl);
      return;
    }
    if (lines.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chess-analysis-empty';
      empty.textContent = 'Нет доступных вариантов для этой позиции';
      this.listElement.appendChild(empty);
      return;
    }
    lines.forEach(line => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = line.rank === 1 ? 'chess-analysis-line chess-analysis-best' : 'chess-analysis-line';
      const rankBadge = document.createElement('span');
      rankBadge.className = 'chess-analysis-rank';
      rankBadge.textContent = `#${line.rank}`;
      const evalBadge = document.createElement('span');
      evalBadge.className = 'chess-analysis-eval';
      evalBadge.textContent = line.scoreLabel;
      const pvText = document.createElement('span');
      pvText.className = 'chess-analysis-pv';
      pvText.textContent = line.pvSan.join(' ');
      row.append(rankBadge, evalBadge, pvText);
      if (line.bestMoveUci) {
        row.addEventListener('click', () => this.onSelectMove(line.bestMoveUci));
      }
      this.listElement.appendChild(row);
    });
  }

  private updateLegend(
    historySan: string | null,
    bestSan: string | null,
    playedSan: string | null,
    playedEval?: MoveEvalEntry
  ): void {
    this.legendElement.innerHTML = '';
    if (playedSan && playedEval) {
      const meta = QUALITY_LABELS[playedEval.quality];
      const playedTag = document.createElement('span');
      playedTag.className = meta.css;
      playedTag.textContent = `Ход: ${playedSan}${meta.glyph} (-${playedEval.cp_loss} cp)`;
      this.legendElement.appendChild(playedTag);
    }
    if (bestSan) {
      const bestTag = document.createElement('span');
      bestTag.className = 'chess-legend-best';
      bestTag.textContent = `● Лучший: ${bestSan}`;
      this.legendElement.appendChild(bestTag);
    }
    if (historySan) {
      const histTag = document.createElement('span');
      histTag.className = 'chess-legend-history';
      histTag.textContent = `● Далее: ${historySan}`;
      this.legendElement.appendChild(histTag);
    }
  }
}
