import { Eye, Send } from 'lucide-react';
import { type FormEvent, type KeyboardEvent } from 'react';
import { MAX_INPUT_LENGTH } from '../../netlify/functions/lib/security';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onShowSolution: () => void;
  disabled: boolean;
  isLoading: boolean;
  turn: number;
  maxTurns: number;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  onShowSolution,
  disabled,
  isLoading,
  turn,
  maxTurns,
}: ComposerProps) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!disabled && !isLoading) {
      onSubmit();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && !isLoading) {
        onSubmit();
      }
    }
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
    >
      <label
        htmlFor="learner-explanation"
        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
      >
        Explain how Binary Search finds 31
      </label>
      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
        {disabled
          ? 'This run has ended. Start a new run below to try again.'
          : `Turn ${Math.min(turn + 1, maxTurns)} of ${maxTurns}. Press Enter to submit or Shift+Enter for a new line.`}
      </p>

      <textarea
        id="learner-explanation"
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={MAX_INPUT_LENGTH}
        disabled={disabled || isLoading}
        placeholder={
          disabled
            ? 'Input disabled — run completed.'
            : 'Example: Start with low = 0, high = 8. First mid = ...'
        }
        className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800/50"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {value.length}/{MAX_INPUT_LENGTH} chars
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {!disabled && (
            <button
              type="button"
              onClick={onShowSolution}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:text-sm"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              Show Solution
            </button>
          )}

          <button
            type="submit"
            disabled={disabled || isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Submit
          </button>
        </div>
      </div>
    </form>
  );
}
