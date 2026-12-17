export const PIECE_PALETTES = {
    I: { main: '#83a598', light: '#8ec07c', dark: '#458588', accent: '#fbf1c7' },
    O: { main: '#fabd2f', light: '#fbf1c7', dark: '#d79921', accent: '#fe8019' },
    T: { main: '#d3869b', light: '#fbf1c7', dark: '#b16286', accent: '#fb4934' },
    S: { main: '#b8bb26', light: '#fbf1c7', dark: '#98971a', accent: '#8ec07c' },
    Z: { main: '#fb4934', light: '#fe8019', dark: '#cc241d', accent: '#fbf1c7' },
    J: { main: '#458588', light: '#83a598', dark: '#076678', accent: '#fbf1c7' },
    L: { main: '#fe8019', light: '#fabd2f', dark: '#d65d0e', accent: '#fbf1c7' }
};
const SHAPES = {
    I: [
        [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
        [{ x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }],
        [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }],
        [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }]
    ],
    O: [
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }]
    ],
    T: [
        [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }],
        [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }],
        [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }]
    ],
    S: [
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
        [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }],
        [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
        [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }]
    ],
    Z: [
        [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }],
        [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
        [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 2 }]
    ],
    J: [
        [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }],
        [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }],
        [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }]
    ],
    L: [
        [{ x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
        [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
        [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 0, y: 2 }],
        [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }]
    ]
};
export class Tetromino {
    constructor(type, spawnX = 3, spawnY = 0) {
        this.type = type;
        this.x = spawnX;
        this.y = spawnY;
        this.rotation = 0;
    }
    getPivotOffset() {
        if (this.type === 'I') {
            return { x: 2, y: 2 };
        }
        if (this.type === 'O') {
            return { x: 2, y: 1 };
        }
        return { x: 1.5, y: 1.5 };
    }
    getBlocks(offsetX = 0, offsetY = 0, rotationOverride) {
        const rot = rotationOverride !== undefined ? ((rotationOverride % 4) + 4) % 4 : this.rotation;
        return SHAPES[this.type][rot].map(cell => ({
            x: this.x + cell.x + offsetX,
            y: this.y + cell.y + offsetY
        }));
    }
    getLocalBlocks() {
        return SHAPES[this.type][0].map(cell => ({ ...cell }));
    }
    clone() {
        const copy = new Tetromino(this.type, this.x, this.y);
        copy.rotation = this.rotation;
        return copy;
    }
}
//# sourceMappingURL=Tetromino.js.map