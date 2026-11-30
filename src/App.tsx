import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eraser,
  Lightbulb,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SudokuBoard } from './components/SudokuBoard';
import { playTone } from './utils/sound';
import {
  cloneBoard,
  generatePuzzle,
  getConflicts,
  getDigitCounts,
  isBoardSolved,
  type Board,
  type Difficulty,
} from './utils/sudoku';

interface HistoryEntry {
  board: Board;
  notes: number[][][];
}

interface SavedState {
  difficulty: Difficulty;
  initial: Board;
  solution: Board;
  board: Board;
  notes: number[][][];
  elapsedSeconds: number;
  hintsUsed: number;
  soundEnabled: boolean;
}

const STORAGE_KEY = 'pure_sudoku_state_v1';

function createEmptyNotes(): number[][][] {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
}

function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((row) => row.map((cell) => [...cell]));
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function loadSavedState(): SavedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedState;
    if (
      parsed &&
      Array.isArray(parsed.board) &&
      parsed.board.length === 9 &&
      Array.isArray(parsed.initial) &&
      Array.isArray(parsed.solution) &&
      Array.isArray(parsed.notes)
    ) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export default function App() {
  const initialSaved = useMemo(() => loadSavedState(), []);

  const [difficulty, setDifficulty] = useState<Difficulty>(
    initialSaved?.difficulty ?? 'easy'
  );
  const [puzzle, setPuzzle] = useState<{ initial: Board; solution: Board }>(() => {
    if (initialSaved) {
      return { initial: initialSaved.initial, solution: initialSaved.solution };
    }
    const generated = generatePuzzle('easy');
    return { initial: generated.initial, solution: generated.solution };
  });

  const [board, setBoard] = useState<Board>(() =>
    initialSaved ? initialSaved.board : cloneBoard(puzzle.initial)
  );
  const [notes, setNotes] = useState<number[][][]>(() =>
    initialSaved ? initialSaved.notes : createEmptyNotes()
  );
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(
    initialSaved?.elapsedSeconds ?? 0
  );
  const [hintsUsed, setHintsUsed] = useState(initialSaved?.hintsUsed ?? 0);
  const [soundEnabled, setSoundEnabled] = useState(
    initialSaved?.soundEnabled ?? true
  );

  const conflicts = useMemo(() => getConflicts(board), [board]);
  const hasAnyConflict = useMemo(
    () => conflicts.some((row) => row.some(Boolean)),
    [conflicts]
  );
  const solved = useMemo(
    () => isBoardSolved(board, puzzle.solution),
    [board, puzzle.solution]
  );
  const digitCounts = useMemo(() => getDigitCounts(board), [board]);
  const filledCount = useMemo(
    () => board.reduce((acc, row) => acc + row.filter((v) => v !== 0).length, 0),
    [board]
  );

  // Save state to localStorage
  useEffect(() => {
    try {
      const payload: SavedState = {
        difficulty,
        initial: puzzle.initial,
        solution: puzzle.solution,
        board,
        notes,
        elapsedSeconds,
        hintsUsed,
        soundEnabled,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [difficulty, puzzle, board, notes, elapsedSeconds, hintsUsed, soundEnabled]);

  // Timer loop
  useEffect(() => {
    if (paused || solved) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, solved]);

  const startNewGame = useCallback(
    (nextDifficulty: Difficulty = difficulty) => {
      const generated = generatePuzzle(nextDifficulty);
      setDifficulty(nextDifficulty);
      setPuzzle({ initial: generated.initial, solution: generated.solution });
      setBoard(cloneBoard(generated.initial));
      setNotes(createEmptyNotes());
      setHistory([]);
      setSelected(null);
      setPaused(false);
      setElapsedSeconds(0);
      setHintsUsed(0);
    },
    [difficulty]
  );

  const pushHistory = useCallback(() => {
    setHistory((prev) => [
      ...prev.slice(-49),
      { board: cloneBoard(board), notes: cloneNotes(notes) },
    ]);
  }, [board, notes]);

  const handleEnterDigit = useCallback(
    (digit: number) => {
      if (paused || solved || !selected) return;
      const [r, c] = selected;
      if (puzzle.initial[r][c] !== 0) return;

      if (notesMode) {
        if (board[r][c] !== 0) return;
        pushHistory();
        const nextNotes = cloneNotes(notes);
        const current = nextNotes[r][c];
        if (current.includes(digit)) {
          nextNotes[r][c] = current.filter((n) => n !== digit);
          playTone('erase', soundEnabled);
        } else {
          nextNotes[r][c] = [...current, digit].sort((a, b) => a - b);
          playTone('tap', soundEnabled);
        }
        setNotes(nextNotes);
        return;
      }

      if (board[r][c] === digit) {
        // Toggle off if clicking same digit again
        pushHistory();
        const nextBoard = cloneBoard(board);
        nextBoard[r][c] = 0;
        setBoard(nextBoard);
        playTone('erase', soundEnabled);
        return;
      }

      pushHistory();
      const nextBoard = cloneBoard(board);
      nextBoard[r][c] = digit;

      // Clean up matching pencil notes in same row, col, and 3x3 box
      const nextNotes = cloneNotes(notes);
      nextNotes[r][c] = [];
      for (let i = 0; i < 9; i++) {
        nextNotes[r][i] = nextNotes[r][i].filter((n) => n !== digit);
        nextNotes[i][c] = nextNotes[i][c].filter((n) => n !== digit);
      }
      const boxRow = Math.floor(r / 3) * 3;
      const boxCol = Math.floor(c / 3) * 3;
      for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
          nextNotes[boxRow + br][boxCol + bc] = nextNotes[boxRow + br][
            boxCol + bc
          ].filter((n) => n !== digit);
        }
      }

      setBoard(nextBoard);
      setNotes(nextNotes);

      const nextConflicts = getConflicts(nextBoard);
      if (isBoardSolved(nextBoard, puzzle.solution)) {
        playTone('win', soundEnabled);
      } else if (nextConflicts[r][c]) {
        playTone('conflict', soundEnabled);
      } else {
        playTone('tap', soundEnabled);
      }
    },
    [paused, solved, selected, puzzle, notesMode, board, notes, pushHistory, soundEnabled]
  );

  const handleErase = useCallback(() => {
    if (paused || solved || !selected) return;
    const [r, c] = selected;
    if (puzzle.initial[r][c] !== 0) return;
    if (board[r][c] === 0 && notes[r][c].length === 0) return;

    pushHistory();
    const nextBoard = cloneBoard(board);
    nextBoard[r][c] = 0;
    const nextNotes = cloneNotes(notes);
    nextNotes[r][c] = [];
    setBoard(nextBoard);
    setNotes(nextNotes);
    playTone('erase', soundEnabled);
  }, [paused, solved, selected, puzzle, board, notes, pushHistory, soundEnabled]);

  const handleUndo = useCallback(() => {
    if (paused || solved || history.length === 0) return;
    const last = history[history.length - 1];
    setBoard(last.board);
    setNotes(last.notes);
    setHistory((prev) => prev.slice(0, -1));
    playTone('erase', soundEnabled);
  }, [paused, solved, history, soundEnabled]);

  const handleHint = useCallback(() => {
    if (paused || solved) return;

    let target: [number, number] | null = null;
    if (selected) {
      const [sr, sc] = selected;
      if (
        puzzle.initial[sr][sc] === 0 &&
        board[sr][sc] !== puzzle.solution[sr][sc]
      ) {
        target = [sr, sc];
      }
    }

    if (!target) {
      const candidates: Array<[number, number]> = [];
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board[r][c] !== puzzle.solution[r][c]) {
            candidates.push([r, c]);
          }
        }
      }
      if (candidates.length === 0) return;
      target = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const [tr, tc] = target;
    const correctDigit = puzzle.solution[tr][tc];
    pushHistory();

    const nextBoard = cloneBoard(board);
    nextBoard[tr][tc] = correctDigit;

    const nextNotes = cloneNotes(notes);
    nextNotes[tr][tc] = [];

    setBoard(nextBoard);
    setNotes(nextNotes);
    setSelected([tr, tc]);
    setHintsUsed((prev) => prev + 1);

    if (isBoardSolved(nextBoard, puzzle.solution)) {
      playTone('win', soundEnabled);
    } else {
      playTone('tap', soundEnabled);
    }
  }, [paused, solved, selected, puzzle, board, notes, pushHistory, soundEnabled]);

  // Keyboard navigation & input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        if (!solved) setPaused((prev) => !prev);
        return;
      }

      if (paused || solved) return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleEnterDigit(Number(e.key));
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleErase();
        return;
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesMode((prev) => !prev);
        return;
      }

      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      const arrowMap: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };

      if (e.key in arrowMap) {
        e.preventDefault();
        const [dr, dc] = arrowMap[e.key];
        setSelected((prev) => {
          if (!prev) return [0, 0];
          const nr = (prev[0] + dr + 9) % 9;
          const nc = (prev[1] + dc + 9) % 9;
          return [nr, nc];
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, solved, handleEnterDigit, handleErase, handleUndo]);

  return (
    <div className="relative min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col overflow-x-hidden">
      {/* Ambient Color Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-sky-200/55 blur-3xl" />
        <div className="absolute top-1/4 -right-24 w-[440px] h-[440px] rounded-full bg-emerald-200/45 blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 w-[520px] h-[520px] rounded-full bg-amber-100/70 blur-3xl" />
        <div className="absolute bottom-10 right-1/4 w-[380px] h-[380px] rounded-full bg-indigo-200/45 blur-3xl" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 w-full border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Pure Sudoku
          </span>

          <div
            className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-lg"
            role="group"
            aria-label="Difficulty"
          >
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => startNewGame(level)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  difficulty === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => startNewGame(difficulty)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Game
          </button>
        </div>
      </header>

      {/* Main Puzzle Workspace */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-[840px] flex flex-col lg:flex-row items-center lg:items-start justify-center gap-8 lg:gap-10">
          {/* Left: 9x9 Sudoku Grid */}
          <div className="w-full max-w-[504px] flex flex-col gap-3">
            <SudokuBoard
              board={board}
              initial={puzzle.initial}
              notes={notes}
              conflicts={conflicts}
              selected={selected}
              paused={paused}
              solved={solved}
              elapsedSeconds={elapsedSeconds}
              hintsUsed={hintsUsed}
              difficulty={difficulty}
              onSelectCell={(r, c) => setSelected([r, c])}
              onResume={() => setPaused(false)}
              onPlayAgain={() => startNewGame(difficulty)}
            />
          </div>

          {/* Right: Controls & Keypad */}
          <aside className="w-full max-w-[504px] lg:w-[296px] flex flex-col gap-5">
            {/* Compact Status Bar */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span className="font-mono-num text-base font-medium text-slate-900">
                  {formatTime(elapsedSeconds)}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono-num text-xs text-slate-500">
                  {filledCount}/81
                </span>
                {hasAnyConflict && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs font-medium text-red-600">
                      Conflict
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => !solved && setPaused((prev) => !prev)}
                  disabled={solved}
                  aria-label={paused ? 'Resume timer' : 'Pause timer'}
                  title={paused ? 'Resume (P)' : 'Pause (P)'}
                  className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 disabled:opacity-40 transition-colors duration-150 cursor-pointer"
                >
                  {paused ? (
                    <Play className="w-4 h-4" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((prev) => !prev)}
                  aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
                  title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
                  className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors duration-150 cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Tool Row */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={paused || solved || history.length === 0}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
                <span className="text-[11px] font-medium">Undo</span>
              </button>

              <button
                type="button"
                onClick={handleErase}
                disabled={
                  paused ||
                  solved ||
                  !selected ||
                  puzzle.initial[selected[0]][selected[1]] !== 0
                }
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                <span className="text-[11px] font-medium">Erase</span>
              </button>

              <button
                type="button"
                onClick={() => setNotesMode((prev) => !prev)}
                aria-pressed={notesMode}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 border rounded-lg transition-colors duration-150 cursor-pointer ${
                  notesMode
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <Pencil className="w-4 h-4" />
                <span className="text-[11px] font-medium">
                  Notes {notesMode ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleHint}
                disabled={paused || solved}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                <span className="text-[11px] font-medium">Hint</span>
              </button>
            </div>

            {/* 3x3 Number Pad */}
            <div className="grid grid-cols-9 lg:grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const count = digitCounts[num];
                const isComplete = count >= 9;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={paused || solved}
                    onClick={() => handleEnterDigit(num)}
                    className={`flex flex-col items-center justify-center py-2.5 lg:py-3.5 rounded-lg border transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${
                      isComplete
                        ? 'bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200/70'
                        : 'bg-white border-slate-200 text-slate-900 hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60'
                    }`}
                  >
                    <span className="font-mono-num text-lg sm:text-xl font-semibold leading-none">
                      {num}
                    </span>
                    <span className="hidden lg:block font-mono-num text-[10px] text-slate-400 mt-1 leading-none">
                      {Math.max(0, 9 - count)} left
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Subtle Keyboard Shortcuts */}
            <p className="hidden lg:block text-xs text-slate-500 text-center pt-1">
              Arrows move · 1–9 enter · N notes · Del erase
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
