import { Moon, Sun, Sparkles } from 'lucide-react';
import type { RunStatus } from '../../shared/types';

interface ProgressHeaderProps {
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
  clarificationUsed: boolean;
  status: RunStatus;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function ProgressHeader({
  turn,
  maxTurns,
  hintsGiven,
  maxHints,
  clarificationUsed,
  status,
  isDark,
  onToggleTheme,
}: ProgressHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sticky top-0 z-20">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
              Teach, Don&apos;t Tell
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Binary Search Socratic Companion
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label={`Turn ${turn} of ${maxTurns}, Hints ${hintsGiven} of ${maxHints}`}
          >
            <span>
              Turn <strong className="font-semibold text-slate-900 dark:text-white">{turn}/{maxTurns}</strong>
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span>
              Hints <strong className="font-semibold text-slate-900 dark:text-white">{hintsGiven}/{maxHints}</strong>
            </span>
            {clarificationUsed && (
              <>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-indigo-700 dark:text-indigo-300">Clarified</span>
              </>
            )}
          </div>

          <span
            className={`hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              status === 'active'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
            }`}
          >
            {status === 'active' ? 'Active Run' : 'Completed'}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
