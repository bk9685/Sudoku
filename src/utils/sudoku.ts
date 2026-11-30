export type Difficulty = 'easy' | 'medium' | 'hard';

export type Board = number[][]; // 9x9 grid, 0 = empty

export interface PuzzleData {
  initial: Board;
  solution: Board;
  difficulty: Difficulty;
}

const CLUE_TARGETS: Record<Difficulty, number> = {
  easy: 42,
  medium: 34,
  hard: 27,
};

function createEmptyBoard(): Board {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isValidPlacement(board: Board, row: number, col: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num || board[i][col] === num) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (board[boxRow + r][boxCol + c] === num) return false;
    }
  }
  return true;
}

function getCandidates(board: Board, row: number, col: number): number[] {
  const used = new Set<number>();
  for (let i = 0; i < 9; i++) {
    if (board[row][i] !== 0) used.add(board[row][i]);
    if (board[i][col] !== 0) used.add(board[i][col]);
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const val = board[boxRow + r][boxCol + c];
      if (val !== 0) used.add(val);
    }
  }
  const res: number[] = [];
  for (let n = 1; n <= 9; n++) {
    if (!used.has(n)) res.push(n);
  }
  return res;
}

function fillBoard(board: Board): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (isValidPlacement(board, r, c, num)) {
            board[r][c] = num;
            if (fillBoard(board)) return true;
            board[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

// Fast MRV solver that counts solutions up to `limit`
function countSolutions(board: Board, limit = 2): number {
  let bestRow = -1;
  let bestCol = -1;
  let bestCandidates: number[] | null = null;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        const candidates = getCandidates(board, r, c);
        if (candidates.length === 0) return 0;
        if (!bestCandidates || candidates.length < bestCandidates.length) {
          bestRow = r;
          bestCol = c;
          bestCandidates = candidates;
          if (candidates.length === 1) break;
        }
      }
    }
    if (bestCandidates && bestCandidates.length === 1) break;
  }

  if (bestRow === -1 || !bestCandidates) return 1;

  let total = 0;
  for (const num of bestCandidates) {
    board[bestRow][bestCol] = num;
    total += countSolutions(board, limit - total);
    board[bestRow][bestCol] = 0;
    if (total >= limit) return total;
  }
  return total;
}

export function generatePuzzle(difficulty: Difficulty): PuzzleData {
  const solution = createEmptyBoard();
  fillBoard(solution);

  const puzzle = cloneBoard(solution);
  const targetClues = CLUE_TARGETS[difficulty];

  // Symmetric cell pairs + center cell for clean visual balance
  const indices = shuffle(Array.from({ length: 81 }, (_, i) => i));
  let clues = 81;

  for (const idx of indices) {
    if (clues <= targetClues) break;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    if (puzzle[r][c] === 0) continue;

    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    const testBoard = cloneBoard(puzzle);
    if (countSolutions(testBoard, 2) === 1) {
      clues--;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return {
    initial: puzzle,
    solution,
    difficulty,
  };
}

export function getConflicts(board: Board): boolean[][] {
  const conflicts: boolean[][] = Array.from({ length: 9 }, () => Array(9).fill(false));

  // Rows & Columns
  for (let i = 0; i < 9; i++) {
    const rowSeen = new Map<number, number[]>();
    const colSeen = new Map<number, number[]>();

    for (let j = 0; j < 9; j++) {
      const rv = board[i][j];
      if (rv !== 0) {
        const list = rowSeen.get(rv) ?? [];
        list.push(j);
        rowSeen.set(rv, list);
      }

      const cv = board[j][i];
      if (cv !== 0) {
        const list = colSeen.get(cv) ?? [];
        list.push(j);
        colSeen.set(cv, list);
      }
    }

    for (const cols of rowSeen.values()) {
      if (cols.length > 1) {
        for (const c of cols) conflicts[i][c] = true;
      }
    }
    for (const rows of colSeen.values()) {
      if (rows.length > 1) {
        for (const r of rows) conflicts[r][i] = true;
      }
    }
  }

  // 3x3 Boxes
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const boxSeen = new Map<number, Array<[number, number]>>();
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) {
          const val = board[r][c];
          if (val !== 0) {
            const list = boxSeen.get(val) ?? [];
            list.push([r, c]);
            boxSeen.set(val, list);
          }
        }
      }
      for (const cells of boxSeen.values()) {
        if (cells.length > 1) {
          for (const [r, c] of cells) conflicts[r][c] = true;
        }
      }
    }
  }

  return conflicts;
}

export function isBoardSolved(board: Board, solution: Board): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] !== solution[r][c]) return false;
    }
  }
  return true;
}

export function getDigitCounts(board: Board): Record<number, number> {
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c];
      if (val >= 1 && val <= 9) {
        counts[val]++;
      }
    }
  }
  return counts;
}
