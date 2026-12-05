import type { FormEvent, KeyboardEvent } from "react";
import { Eye, Send } from "lucide-react";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onShowSolution: () => void;
  disabled: boolean;
  loading: boolean;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  onShowSolution,
  disabled,
  loading,
}: ComposerProps) {
  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!disabled && !loading) {
      onSubmit();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!disabled && !loading) {
        onSubmit();
      }
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <label
        htmlFor="learner-response"
        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        Your Explanation
      </label>

      <textarea
        id="learner-response"
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled || loading}
        maxLength={2000}
        placeholder={
          disabled
            ? "This run has ended. Click Start New Run below to try again."
            : "Explain how Binary Search finds 31 (initial low/high, each mid & value, bound updates, final index, and mids inspected)..."
        }
        className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500/30 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-900/60"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onShowSolution}
          disabled={disabled || loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-indigo-400"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Show Solution
        </button>

        <button
          type="submit"
          disabled={disabled || loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600 dark:focus-visible:outline-indigo-400"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {loading ? "Evaluating..." : "Submit"}
        </button>
      </div>
    </form>
  );
}
