export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export class ColorUtils {

  public static hexToRgb(hex: string): RgbColor {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  public static mixRgb(base: RgbColor, tint: RgbColor, ratio: number): string {
    const r = Math.round(base.r + (tint.r - base.r) * ratio);
    const g = Math.round(base.g + (tint.g - base.g) * ratio);
    const b = Math.round(base.b + (tint.b - base.b) * ratio);
    return `rgb(${r}, ${g}, ${b})`;
  }

  public static mixHex(baseHex: string, tintHex: string, ratio: number): string {
    return this.mixRgb(this.hexToRgb(baseHex), this.hexToRgb(tintHex), ratio);
  }

  public static rgba(color: RgbColor, alpha: number): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
  }

  public static hexToRgba(hex: string, alpha: number): string {
    return this.rgba(this.hexToRgb(hex), alpha);
  }

  public static blendToAsh(hex: string, factor: number, shade: number = 0.35): string {
    const t = Math.min(1, Math.max(0, factor));
    const { r, g, b } = this.hexToRgb(hex);
    if (t <= 0) {
      return `rgb(${r}, ${g}, ${b})`;
    }
    const luma = r * 0.299 + g * 0.587 + b * 0.114;
    const ashR = luma * 0.42 + 146 * shade;
    const ashG = luma * 0.4 + 131 * shade;
    const ashB = luma * 0.38 + 116 * shade;
    const outR = Math.round(r + (ashR - r) * t);
    const outG = Math.round(g + (ashG - g) * t);
    const outB = Math.round(b + (ashB - b) * t);
    return `rgb(${outR}, ${outG}, ${outB})`;
  }
}
