import { Direction, LevelPalette, Point } from './Types.js';

export class SnakeHeadRenderer {

  public render(
    ctx: CanvasRenderingContext2D,
    head: Point,
    direction: Direction,
    palette: LevelPalette,
    gridSize: number,
    mouthOpen: number,
    phase: number,
    isGameOver: boolean,
    length: number
  ): void {
    const half = gridSize / 2;
    const cx = head.x * gridSize + half;
    const cy = head.y * gridSize + half;
    const growthScale = 1.05 + Math.min(0.14, Math.max(0, (length - 3) * 0.008));
    const radius = (gridSize * growthScale) / 2;
    const angleMap: Record<Direction, number> = {
      RIGHT: 0,
      DOWN: Math.PI / 2,
      LEFT: Math.PI,
      UP: -Math.PI / 2
    };
    const jawAngle = 0.06 + mouthOpen * 0.68;
    const shadowOffset = gridSize * 0.16;
    ctx.save();
    ctx.translate(cx + shadowOffset, cy + shadowOffset * 1.15);
    ctx.rotate(angleMap[direction]);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = gridSize * 0.28;
    if (length >= 16) {
      this.drawHeadHorns(ctx, radius, 'rgba(10, 12, 12, 0.52)');
    }
    this.drawFierceSkull(ctx, radius, jawAngle, 'rgba(10, 12, 12, 0.52)');
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleMap[direction]);
    if (!isGameOver) {
      this.drawForkedTongue(ctx, radius, gridSize, phase, mouthOpen);
    }
    if (length >= 16) {
      this.drawHeadHorns(ctx, radius, palette.accent);
    }
    ctx.fillStyle = '#9d0006';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
    ctx.fill();
    this.drawFangs(ctx, radius, jawAngle, mouthOpen);
    this.drawFierceSkull(ctx, radius, jawAngle, palette.head);
    this.drawNostrils(ctx, radius, gridSize, jawAngle);
    if (isGameOver) {
      this.drawCrashedEyes(ctx, radius, gridSize, jawAngle);
    } else {
      this.drawFierceEyes(ctx, radius, gridSize, jawAngle);
    }
    ctx.restore();
  }

  private drawHeadHorns(ctx: CanvasRenderingContext2D, radius: number, color: string): void {
    ctx.fillStyle = color;
    [-1, 1].forEach(side => {
      ctx.beginPath();
      ctx.moveTo(-radius * 0.25, side * radius * 0.68);
      ctx.quadraticCurveTo(
        -radius * 0.75,
        side * radius * 1.25,
        -radius * 1.25,
        side * radius * 1.05
      );
      ctx.quadraticCurveTo(
        -radius * 0.75,
        side * radius * 0.85,
        -radius * 0.55,
        side * radius * 0.55
      );
      ctx.closePath();
      ctx.fill();
    });
  }

  private drawForkedTongue(
    ctx: CanvasRenderingContext2D,
    radius: number,
    gridSize: number,
    phase: number,
    mouthOpen: number
  ): void {
    const scale = gridSize / 20;
    const flick = Math.max(0, Math.sin(phase * 1.6));
    const reach = mouthOpen > 0.2 ? radius * 0.5 : flick * radius * 0.72;
    if (reach < 1.5 * scale) {
      return;
    }
    const base = radius * 0.65;
    const tip = base + reach;
    const fork = tip - 2.6 * scale;
    const wiggle = Math.sin(phase * 9) * 1.1 * scale;
    ctx.strokeStyle = '#fb4934';
    ctx.lineWidth = 1.4 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base, 0);
    ctx.lineTo(fork, wiggle * 0.4);
    ctx.moveTo(fork, wiggle * 0.4);
    ctx.lineTo(tip, -2.1 * scale + wiggle);
    ctx.moveTo(fork, wiggle * 0.4);
    ctx.lineTo(tip, 2.1 * scale + wiggle);
    ctx.stroke();
  }

  private drawFierceSkull(
    ctx: CanvasRenderingContext2D,
    radius: number,
    jawAngle: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.2, 0);
    ctx.lineTo(Math.cos(jawAngle) * radius * 1.05, Math.sin(jawAngle) * radius * 0.96);
    ctx.lineTo(radius * 0.25, radius * 1.04);
    ctx.quadraticCurveTo(-radius * 0.45, radius * 0.95, -radius * 0.85, radius * 0.45);
    ctx.arc(0, 0, radius * 0.92, Math.PI * 0.82, Math.PI * 1.18);
    ctx.quadraticCurveTo(-radius * 0.45, -radius * 0.95, radius * 0.25, -radius * 1.04);
    ctx.lineTo(Math.cos(-jawAngle) * radius * 1.05, Math.sin(-jawAngle) * radius * 0.96);
    ctx.closePath();
    ctx.fill();
  }

  private drawFangs(
    ctx: CanvasRenderingContext2D,
    radius: number,
    jawAngle: number,
    mouthOpen: number
  ): void {
    if (mouthOpen <= 0.05) {
      return;
    }
    ctx.fillStyle = '#fbf1c7';
    const outerBase = radius * 0.88;
    const outerTip = radius * 0.52;
    const innerBase = radius * 0.62;
    const innerTip = radius * 0.36;
    [-1, 1].forEach(side => {
      const edge = side * jawAngle;
      ctx.beginPath();
      ctx.moveTo(Math.cos(edge) * outerBase, Math.sin(edge) * outerBase);
      ctx.lineTo(
        Math.cos(edge - side * 0.17) * outerBase,
        Math.sin(edge - side * 0.17) * outerBase
      );
      ctx.lineTo(
        Math.cos(edge - side * 0.08) * outerTip,
        Math.sin(edge - side * 0.08) * outerTip
      );
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(edge - side * 0.2) * innerBase,
        Math.sin(edge - side * 0.2) * innerBase
      );
      ctx.lineTo(
        Math.cos(edge - side * 0.34) * innerBase,
        Math.sin(edge - side * 0.34) * innerBase
      );
      ctx.lineTo(
        Math.cos(edge - side * 0.27) * innerTip,
        Math.sin(edge - side * 0.27) * innerTip
      );
      ctx.closePath();
      ctx.fill();
    });
  }

  private drawNostrils(
    ctx: CanvasRenderingContext2D,
    radius: number,
    gridSize: number,
    jawAngle: number
  ): void {
    const scale = gridSize / 20;
    const nostrilX = radius * 0.72;
    const nostrilY = Math.max(radius * 0.24, Math.sin(jawAngle) * radius * 0.55 + 1.4 * scale);
    ctx.fillStyle = '#1d2021';
    [-1, 1].forEach(side => {
      ctx.beginPath();
      ctx.ellipse(nostrilX, side * nostrilY, 1.3 * scale, 0.7 * scale, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawFierceEyes(
    ctx: CanvasRenderingContext2D,
    radius: number,
    gridSize: number,
    jawAngle: number
  ): void {
    const scale = gridSize / 20;
    const eyeX = radius * 0.12;
    const eyeY = Math.max(radius * 0.52, Math.sin(jawAngle) * radius * 0.65 + 2.4 * scale);
    [-1, 1].forEach(side => {
      const y = side * eyeY;
      ctx.fillStyle = '#fb4934';
      ctx.beginPath();
      ctx.moveTo(eyeX - 2.6 * scale, y + side * 0.5 * scale);
      ctx.lineTo(eyeX + 2.6 * scale, y - side * 1.4 * scale);
      ctx.lineTo(eyeX + 1.2 * scale, y + side * 2.4 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fabd2f';
      ctx.beginPath();
      ctx.ellipse(eyeX + 0.5 * scale, y + side * 0.3 * scale, 1.4 * scale, 0.65 * scale, -side * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1d2021';
      ctx.lineWidth = 2.1 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeX - 3.2 * scale, y + side * 2.8 * scale);
      ctx.lineTo(eyeX + 3.4 * scale, y - side * 1.9 * scale);
      ctx.stroke();
    });
  }

  private drawCrashedEyes(
    ctx: CanvasRenderingContext2D,
    radius: number,
    gridSize: number,
    jawAngle: number
  ): void {
    const scale = gridSize / 20;
    const eyeX = radius * 0.12;
    const eyeY = Math.max(radius * 0.52, Math.sin(jawAngle) * radius * 0.65 + 2.4 * scale);
    const arm = 2.1 * scale;
    ctx.strokeStyle = '#1d2021';
    ctx.lineWidth = 1.9 * scale;
    ctx.lineCap = 'round';
    [-1, 1].forEach(side => {
      const y = side * eyeY;
      ctx.beginPath();
      ctx.moveTo(eyeX - arm, y - arm);
      ctx.lineTo(eyeX + arm, y + arm);
      ctx.moveTo(eyeX - arm, y + arm);
      ctx.lineTo(eyeX + arm, y - arm);
      ctx.stroke();
    });
  }
}
