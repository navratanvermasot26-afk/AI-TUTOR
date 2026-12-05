import { AlertTriangle, Moon, Sun } from "lucide-react";

interface ProgressHeaderProps {
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  fallbackBanner: string | null;
  errorMessage: string | null;
}

export function ProgressHeader({
  turn,
  maxTurns,
  hintsGiven,
  maxHints,
  darkMode,
  onToggleDarkMode,
  fallbackBanner,
  errorMessage,
}: ProgressHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
            Teach, Don&apos;t Tell
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Socratic Binary Search Tutor
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label={`Turn ${turn} of ${maxTurns}, Hints ${hintsGiven} of ${maxHints}`}
          >
            <span>
              Turn {turn}/{maxTurns}
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
              •
            </span>
            <span>
              Hints {hintsGiven}/{maxHints}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-indigo-400"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {fallbackBanner && (
        <div
          role="status"
          className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{fallbackBanner} — using deterministic rule-based tutoring.</span>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <div className="mx-auto max-w-6xl">{errorMessage}</div>
        </div>
      )}
    </header>
  );
}
