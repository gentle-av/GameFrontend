export class ColorUtils {
    static hexToRgb(hex) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }
    static mixRgb(base, tint, ratio) {
        const r = Math.round(base.r + (tint.r - base.r) * ratio);
        const g = Math.round(base.g + (tint.g - base.g) * ratio);
        const b = Math.round(base.b + (tint.b - base.b) * ratio);
        return `rgb(${r}, ${g}, ${b})`;
    }
    static mixHex(baseHex, tintHex, ratio) {
        return this.mixRgb(this.hexToRgb(baseHex), this.hexToRgb(tintHex), ratio);
    }
    static rgba(color, alpha) {
        return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
    }
    static hexToRgba(hex, alpha) {
        return this.rgba(this.hexToRgb(hex), alpha);
    }
    static blendToAsh(hex, factor, shade = 0.35) {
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
//# sourceMappingURL=ColorUtils.js.map