import { BoardSize, CellState, GoMoveRecord, GoPoint, StoneColor } from './GoTypes.js';
const GTP_COLUMNS = 'ABCDEFGHJKLMNOPQRST';

export class GoRules {
  private size: BoardSize = 9;
  private board: CellState[][] = [];
  private turn: StoneColor = 'black';
  private captures: Record<StoneColor, number> = { black: 0, white: 0 };
  private history: GoMoveRecord[] = [];
  private previousBoardHash: string = '';
  private consecutivePasses: number = 0;

  constructor(size: BoardSize = 9) {
    this.reset(size);
  }

  public reset(size: BoardSize = this.size): void {
    this.size = size;
    this.board = Array.from({ length: size }, () => Array<CellState>(size).fill(null));
    this.turn = 'black';
    this.captures = { black: 0, white: 0 };
    this.history = [];
    this.previousBoardHash = '';
    this.consecutivePasses = 0;
  }

  public getSize(): BoardSize {
    return this.size;
  }

  public getTurn(): StoneColor {
    return this.turn;
  }

  public getStone(x: number, y: number): CellState {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) {
      return null;
    }
    return this.board[y][x];
  }

  public getCaptures(): Record<StoneColor, number> {
    return { ...this.captures };
  }

  public getHistory(): GoMoveRecord[] {
    return [...this.history];
  }

  public getLastMove(): GoMoveRecord | null {
    return this.history.length > 0 ? this.history[this.history.length - 1] : null;
  }

  public isDoublePass(): boolean {
    return this.consecutivePasses >= 2;
  }

  public pointToVertex(pt: GoPoint): string {
    const col = GTP_COLUMNS[pt.x] ?? 'A';
    const row = this.size - pt.y;
    return `${col}${row}`;
  }

  public vertexToPoint(vertex: string): GoPoint | null {
    const upper = vertex.trim().toUpperCase();
    if (!upper || upper === 'PASS' || upper === 'RESIGN' || upper.length < 2) {
      return null;
    }
    const x = GTP_COLUMNS.indexOf(upper[0]);
    const row = parseInt(upper.slice(1), 10);
    if (x < 0 || x >= this.size || Number.isNaN(row) || row < 1 || row > this.size) {
      return null;
    }
    return { x, y: this.size - row };
  }

  public canPlayAt(x: number, y: number, color: StoneColor = this.turn): boolean {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) {
      return false;
    }
    if (this.board[y][x] !== null) {
      return false;
    }
    const sim = this.simulatePlacement(x, y, color);
    if (!sim.valid) {
      return false;
    }
    return sim.hash !== this.previousBoardHash;
  }

  public playAt(x: number, y: number): { ok: boolean; reason?: string } {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) {
      return { ok: false, reason: 'Вне доски' };
    }
    if (this.board[y][x] !== null) {
      return { ok: false, reason: 'Пункт занят' };
    }
    const sim = this.simulatePlacement(x, y, this.turn);
    if (!sim.valid) {
      return { ok: false, reason: 'Самоубийственный ход запрещён' };
    }
    if (sim.hash === this.previousBoardHash) {
      return { ok: false, reason: 'Правило Ко: нельзя повторять позицию' };
    }
    this.previousBoardHash = this.computeHash(this.board);
    this.board = sim.nextBoard;
    this.captures[this.turn] += sim.capturedCount;
    this.consecutivePasses = 0;
    this.history.push({
      color: this.turn,
      vertex: this.pointToVertex({ x, y }),
      point: { x, y },
      capturedCount: sim.capturedCount
    });
    this.turn = this.turn === 'black' ? 'white' : 'black';
    return { ok: true };
  }

  public playPass(): void {
    this.previousBoardHash = this.computeHash(this.board);
    this.consecutivePasses += 1;
    this.history.push({
      color: this.turn,
      vertex: 'PASS',
      point: null,
      capturedCount: 0
    });
    this.turn = this.turn === 'black' ? 'white' : 'black';
  }

  public playVertex(vertex: string): { ok: boolean; isResign?: boolean; isPass?: boolean; reason?: string } {
    const upper = vertex.trim().toUpperCase();
    if (upper === 'RESIGN') {
      return { ok: true, isResign: true };
    }
    if (upper === 'PASS') {
      this.playPass();
      return { ok: true, isPass: true };
    }
    const pt = this.vertexToPoint(upper);
    if (!pt) {
      return { ok: false, reason: `Некорректная координата: ${vertex}` };
    }
    return this.playAt(pt.x, pt.y);
  }

  private simulatePlacement(
    x: number,
    y: number,
    color: StoneColor
  ): { valid: boolean; nextBoard: CellState[][]; capturedCount: number; hash: string } {
    const nextBoard = this.board.map(row => [...row]);
    nextBoard[y][x] = color;
    const opponent: StoneColor = color === 'black' ? 'white' : 'black';
    let capturedCount = 0;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= this.size || ny < 0 || ny >= this.size) {
        continue;
      }
      if (nextBoard[ny][nx] === opponent) {
        const groupInfo = this.collectGroup(nextBoard, nx, ny);
        if (groupInfo.liberties === 0) {
          for (const stone of groupInfo.stones) {
            nextBoard[stone.y][stone.x] = null;
          }
          capturedCount += groupInfo.stones.length;
        }
      }
    }
    const ownGroup = this.collectGroup(nextBoard, x, y);
    if (ownGroup.liberties === 0) {
      return { valid: false, nextBoard, capturedCount: 0, hash: '' };
    }
    return {
      valid: true,
      nextBoard,
      capturedCount,
      hash: this.computeHash(nextBoard)
    };
  }

  private collectGroup(
    grid: CellState[][],
    startX: number,
    startY: number
  ): { stones: GoPoint[]; liberties: number } {
    const targetColor = grid[startY][startX];
    if (!targetColor) {
      return { stones: [], liberties: 0 };
    }
    const visited = new Set<string>();
    const libertySet = new Set<string>();
    const stones: GoPoint[] = [];
    const queue: GoPoint[] = [{ x: startX, y: startY }];
    visited.add(`${startX},${startY}`);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      stones.push(curr);
      for (const [dx, dy] of dirs) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (nx < 0 || nx >= this.size || ny < 0 || ny >= this.size) {
          continue;
        }
        const cell = grid[ny][nx];
        const key = `${nx},${ny}`;
        if (cell === null) {
          libertySet.add(key);
        } else if (cell === targetColor && !visited.has(key)) {
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    return { stones, liberties: libertySet.size };
  }

  private computeHash(grid: CellState[][]): string {
    return grid
      .map(row => row.map(c => (c === 'black' ? 'B' : c === 'white' ? 'W' : '.')).join(''))
      .join('/');
  }
}
