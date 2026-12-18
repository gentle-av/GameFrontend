export const CHESS_PALETTES = [
    {
        id: 'orange',
        boardTint: '#fe8019',
        whiteTrim: '#d65d0e',
        whiteGlow: '#fabd2f',
        blackTint: '#3c2a1e',
        blackTrim: '#fe8019',
        blackRim: '#fabd2f'
    },
    {
        id: 'lime',
        boardTint: '#b8bb26',
        whiteTrim: '#79740e',
        whiteGlow: '#b8bb26',
        blackTint: '#2b331d',
        blackTrim: '#b8bb26',
        blackRim: '#ebdbb2'
    },
    {
        id: 'aqua',
        boardTint: '#83a598',
        whiteTrim: '#458588',
        whiteGlow: '#8ec07c',
        blackTint: '#1f2d30',
        blackTrim: '#83a598',
        blackRim: '#8ec07c'
    },
    {
        id: 'purple',
        boardTint: '#d3869b',
        whiteTrim: '#b16286',
        whiteGlow: '#d3869b',
        blackTint: '#33202a',
        blackTrim: '#d3869b',
        blackRim: '#fabd2f'
    },
    {
        id: 'emerald',
        boardTint: '#8ec07c',
        whiteTrim: '#689d6a',
        whiteGlow: '#b8bb26',
        blackTint: '#1e3026',
        blackTrim: '#8ec07c',
        blackRim: '#fbf1c7'
    },
    {
        id: 'gold',
        boardTint: '#fabd2f',
        whiteTrim: '#d79921',
        whiteGlow: '#fe8019',
        blackTint: '#362b1b',
        blackTrim: '#fabd2f',
        blackRim: '#fb4934'
    }
];
export function pickRandomChessPalette(excludeId) {
    const candidates = excludeId
        ? CHESS_PALETTES.filter(p => p.id !== excludeId)
        : CHESS_PALETTES;
    const pool = candidates.length > 0 ? candidates : CHESS_PALETTES;
    return pool[Math.floor(Math.random() * pool.length)];
}
//# sourceMappingURL=ChessTheme.js.map