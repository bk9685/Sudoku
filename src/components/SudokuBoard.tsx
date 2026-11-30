import React from 'react';
import { Check, Play, RotateCcw } from 'lucide-react';
import type { Board, Difficulty } from '../utils/sudoku';

interface SudokuBoardProps {
  board: Board;
  initial: Board;
  notes: number[][][];
  conflicts: boolean[][];
  selected: [number, number] | null;
  paused: boolean;
  solved: boolean;
  elapsedSeconds: number;
  hintsUsed: number;
  difficulty: Difficulty;
  onSelectCell: (row: number, col: number) => void;
  onResume: () => void;
  onPlayAgain: () => void;
}

interface ParticleSpec {
  tx: string;
  ty: string;
  rot: string;
  delay: string;
  color: string;
  shape: 'rect' | 'circle' | 'pill';
}

const CELEBRATION_PARTICLES: ParticleSpec[] = [
  { tx: '-165px', ty: '-145px', rot: '-140deg', delay: '40ms', color: 'bg-blue-500', shape: 'rect' },
  { tx: '-120px', ty: '-175px', rot: '110deg', delay: '80ms', color: 'bg-emerald-500', shape: 'circle' },
  { tx: '-65px', ty: '-190px', rot: '-85deg', delay: '20ms', color: 'bg-amber-400', shape: 'pill' },
  { tx: '0px', ty: '-195px', rot: '160deg', delay: '60ms', color: 'bg-indigo-500', shape: 'rect' },
  { tx: '65px', ty: '-185px', rot: '-120deg', delay: '30ms', color: 'bg-sky-400', shape: 'circle' },
  { tx: '125px', ty: '-165px', rot: '95deg', delay: '90ms', color: 'bg-rose-400', shape: 'pill' },
  { tx: '170px', ty: '-135px', rot: '-175deg', delay: '50ms', color: 'bg-emerald-400', shape: 'rect' },
  { tx: '-195px', ty: '-70px', rot: '130deg', delay: '70ms', color: 'bg-amber-500', shape: 'circle' },
  { tx: '-145px', ty: '-85px', rot: '-65deg', delay: '110ms', color: 'bg-indigo-400', shape: 'pill' },
  { tx: '145px', ty: '-80px', rot: '145deg', delay: '100ms', color: 'bg-blue-400', shape: 'circle' },
  { tx: '195px', ty: '-55px', rot: '-110deg', delay: '60ms', color: 'bg-amber-400', shape: 'rect' },
  { tx: '-200px', ty: '15px', rot: '90deg', delay: '45ms', color: 'bg-sky-500', shape: 'pill' },
  { tx: '-150px', ty: '40px', rot: '-150deg', delay: '120ms', color: 'bg-rose-400', shape: 'circle' },
  { tx: '155px', ty: '35px', rot: '125deg', delay: '115ms', color: 'bg-emerald-500', shape: 'rect' },
  { tx: '205px', ty: '10px', rot: '-95deg', delay: '55ms', color: 'bg-indigo-500', shape: 'pill' },
  { tx: '-170px', ty: '115px', rot: '170deg', delay: '85ms', color: 'bg-emerald-400', shape: 'rect' },
  { tx: '-115px', ty: '145px', rot: '-125deg', delay: '130ms', color: 'bg-blue-500', shape: 'circle' },
  { tx: '-50px', ty: '155px', rot: '105deg', delay: '75ms', color: 'bg-amber-400', shape: 'pill' },
  { tx: '55px', ty: '160px', rot: '-145deg', delay: '95ms', color: 'bg-sky-400', shape: 'rect' },
  { tx: '120px', ty: '140px', rot: '80deg', delay: '135ms', color: 'bg-rose-400', shape: 'circle' },
  { tx: '175px', ty: '110px', rot: '-160deg', delay: '65ms', color: 'bg-indigo-400', shape: 'pill' },
  { tx: '-85px', ty: '-125px', rot: '155deg', delay: '150ms', color: 'bg-rose-400', shape: 'rect' },
  { tx: '90px', ty: '-120px', rot: '-135deg', delay: '145ms', color: 'bg-amber-400', shape: 'circle' },
  { tx: '-80px', ty: '105px', rot: '115deg', delay: '155ms', color: 'bg-indigo-400', shape: 'pill' },
  { tx: '85px', ty: '100px', rot: '-100deg', delay: '160ms', color: 'bg-emerald-500', shape: 'rect' },
];

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SudokuBoard: React.FC<SudokuBoardProps> = ({
  board,
  initial,
  notes,
  conflicts,
  selected,
  paused,
  solved,
  elapsedSeconds,
  hintsUsed,
  difficulty,
  onSelectCell,
  onResume,
  onPlayAgain,
}) => {
  const selectedVal = selected ? board[selected[0]][selected[1]] : 0;

  return (
    <div className="relative w-full max-w-[504px] aspect-square bg-white border-2 border-slate-800 rounded-lg overflow-hidden select-none shadow-sm">
      <div
        className="grid grid-cols-9 grid-rows-9 w-full h-full"
        role="grid"
        aria-label="Sudoku puzzle grid"
      >
        {board.map((row, rIdx) =>
          row.map((val, cIdx) => {
            const isGiven = initial[rIdx][cIdx] !== 0;
            const isSelected = selected?.[0] === rIdx && selected?.[1] === cIdx;
            const isSameRowOrCol =
              selected !== null && (selected[0] === rIdx || selected[1] === cIdx);
            const isSameBox =
              selected !== null &&
              Math.floor(selected[0] / 3) === Math.floor(rIdx / 3) &&
              Math.floor(selected[1] / 3) === Math.floor(cIdx / 3);
            const isRelated = !isSelected && (isSameRowOrCol || isSameBox);
            const isSameNumber = !isSelected && selectedVal !== 0 && val === selectedVal;
            const hasConflict = conflicts[rIdx][cIdx];
            const cellNotes = notes[rIdx][cIdx];

            // Box borders
            const borderRight =
              cIdx === 8
                ? ''
                : (cIdx + 1) % 3 === 0
                  ? 'border-r-2 border-r-slate-800'
                  : 'border-r border-r-slate-200';
            const borderBottom =
              rIdx === 8
                ? ''
                : (rIdx + 1) % 3 === 0
                  ? 'border-b-2 border-b-slate-800'
                  : 'border-b border-b-slate-200';

            let bgClass = 'bg-white hover:bg-slate-50';
            if (isSelected) {
              bgClass = hasConflict ? 'bg-red-100' : 'bg-blue-100';
            } else if (hasConflict) {
              bgClass = 'bg-red-50';
            } else if (isSameNumber) {
              bgClass = 'bg-indigo-100/75';
            } else if (isRelated) {
              bgClass = 'bg-slate-100/80';
            }

            let textClass = 'text-blue-600 font-medium';
            if (hasConflict) {
              textClass = 'text-red-600 font-semibold';
            } else if (isGiven) {
              textClass = 'text-slate-900 font-semibold';
            }

            return (
              <button
                key={`${rIdx}-${cIdx}`}
                type="button"
                role="gridcell"
                aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}${val ? `, value ${val}` : ', empty'}${hasConflict ? ', conflict' : ''}`}
                aria-selected={isSelected}
                onClick={() => onSelectCell(rIdx, cIdx)}
                style={
                  solved
                    ? ({ '--cell-delay': `${(rIdx + cIdx) * 28}ms` } as React.CSSProperties)
                    : undefined
                }
                className={`relative flex items-center justify-center transition-colors duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${borderRight} ${borderBottom} ${bgClass} ${
                  solved ? 'animate-cell-celebrate' : ''
                }`}
              >
                {!paused && val !== 0 ? (
                  <span
                    className={`font-mono-num text-xl sm:text-2xl leading-none ${textClass}`}
                  >
                    {val}
                  </span>
                ) : !paused && cellNotes.length > 0 ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 sm:p-1 pointer-events-none">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <span
                        key={n}
                        className={`flex items-center justify-center font-mono-num text-[9px] sm:text-[10px] leading-none ${
                          cellNotes.includes(n)
                            ? selectedVal === n
                              ? 'text-blue-700 font-bold'
                              : 'text-slate-500 font-medium'
                            : 'text-transparent'
                        }`}
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                ) : null}

                {hasConflict && !paused && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-500"
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Paused overlay */}
      {paused && !solved && (
        <div className="absolute inset-0 bg-white/95 backdrop-blur-[2px] flex flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-slate-900">Game Paused</h2>
            <p className="text-sm text-slate-500">
              Timer stopped at <span className="font-mono-num text-slate-700">{formatTime(elapsedSeconds)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Resume
          </button>
        </div>
      )}

      {/* Victory overlay with CSS confetti particle burst */}
      {solved && (
        <div className="animate-victory-fade absolute inset-0 bg-white/90 backdrop-blur-[3px] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
          {/* Particle burst layer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            {CELEBRATION_PARTICLES.map((p, idx) => {
              const sizeClass =
                p.shape === 'circle'
                  ? 'w-2.5 h-2.5 rounded-full'
                  : p.shape === 'pill'
                    ? 'w-3.5 h-1.5 rounded-full'
                    : 'w-2.5 h-2.5 rounded-[2px]';
              return (
                <span
                  key={idx}
                  style={
                    {
                      '--tx': p.tx,
                      '--ty': p.ty,
                      '--rot': p.rot,
                      '--delay': p.delay,
                    } as React.CSSProperties
                  }
                  className={`animate-confetti-piece absolute ${sizeClass} ${p.color}`}
                />
              );
            })}
          </div>

          <div className="animate-victory-pop relative z-10 flex flex-col items-center gap-5">
            {/* Celebratory check mark with expanding pulse ring */}
            <div className="relative flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
              <span
                aria-hidden="true"
                className="animate-ring-expand absolute inset-0 rounded-full border-2 border-emerald-400"
              />
              <Check className="w-6 h-6 stroke-[2.5]" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-blue-600 capitalize">
                {difficulty} puzzle complete
              </p>
              <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
                Well Solved
              </h2>
              <div className="flex items-center justify-center gap-2.5 text-sm text-slate-600 pt-1">
                <span className="font-mono-num">{formatTime(elapsedSeconds)}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  {hintsUsed === 0
                    ? 'No hints'
                    : `${hintsUsed} ${hintsUsed === 1 ? 'hint' : 'hints'}`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
