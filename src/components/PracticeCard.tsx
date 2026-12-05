import { useState } from "react";
import { ChevronLeft, ChevronRight, Target } from "lucide-react";
import {
  PRACTICE_ARRAY,
  PRACTICE_TARGET,
  REFERENCE_STEPS,
} from "../../shared/conceptCard.ts";
import type { RunStatus } from "../../shared/types.ts";

interface PracticeCardProps {
  status: RunStatus;
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
}

export function PracticeCard({
  status,
  turn,
  maxTurns,
  hintsGiven,
  maxHints,
}: PracticeCardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const showVisualizer = status === "completed";
  const currentStep = REFERENCE_STEPS[stepIndex] ?? REFERENCE_STEPS[0]!;

  return (
    <aside
      aria-label="Practice Problem"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Binary Search Practice
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
          <Target className="h-3.5 w-3.5" aria-hidden="true" />
          Target: {PRACTICE_TARGET}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Sorted, distinct, zero-indexed array (<code className="font-mono">n = 9</code>):
      </p>

      <div
        className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-9"
        role="list"
        aria-label="Practice array elements with indices"
      >
        {PRACTICE_ARRAY.map((val, idx) => {
          const isLow = showVisualizer && idx === currentStep.low;
          const isHigh = showVisualizer && idx === currentStep.high;
          const isMid = showVisualizer && idx === currentStep.mid;
          const inRange =
            showVisualizer && idx >= currentStep.low && idx <= currentStep.high;

          let boxClass =
            "border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100";
          if (showVisualizer) {
            if (isMid) {
              boxClass =
                "border-indigo-500 bg-indigo-100 text-indigo-950 ring-2 ring-indigo-500/40 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-100";
            } else if (!inRange) {
              boxClass =
                "border-slate-200 bg-slate-100/60 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600";
            }
          }

          return (
            <div
              key={idx}
              role="listitem"
              className={`flex flex-col items-center rounded-lg border px-1.5 py-2 text-center transition ${boxClass}`}
            >
              <span className="font-mono text-sm font-bold">{val}</span>
              <span className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                [{idx}]
              </span>
              {showVisualizer && (isLow || isMid || isHigh) && (
                <span className="mt-1 rounded bg-slate-900/10 px-1 font-mono text-[10px] font-semibold uppercase tracking-tight dark:bg-white/10">
                  {[isLow ? "L" : "", isMid ? "M" : "", isHigh ? "H" : ""]
                    .filter(Boolean)
                    .join("/")}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
        <p className="font-semibold text-slate-900 dark:text-slate-100">Your Task</p>
        <p className="mt-1">
          Explain how Binary Search finds <strong>{PRACTICE_TARGET}</strong>. Include:
          initial <code className="font-mono">low</code>/<code className="font-mono">high</code>,{" "}
          <code className="font-mono">mid</code> index &amp; value in every iteration, how{" "}
          <code className="font-mono">low</code>/<code className="font-mono">high</code> update,
          final index, and total mids inspected.
        </p>
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Progress: Turn {turn}/{maxTurns} • Hints {hintsGiven}/{maxHints}
        </p>
      </div>

      {showVisualizer && (
        <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-950 dark:text-indigo-200">
              Step-Through Replay (Iter {currentStep.iter}/3)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                disabled={stepIndex === 0}
                aria-label="Previous binary search step"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-indigo-200 bg-white text-indigo-900 disabled:opacity-40 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setStepIndex((i) => Math.min(REFERENCE_STEPS.length - 1, i + 1))
                }
                disabled={stepIndex === REFERENCE_STEPS.length - 1}
                aria-label="Next binary search step"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-indigo-200 bg-white text-indigo-900 disabled:opacity-40 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="mt-1.5 font-mono text-xs text-indigo-900 dark:text-indigo-200">
            low={currentStep.low}, high={currentStep.high}, mid={currentStep.mid} (arr[
            {currentStep.mid}]={currentStep.arrMid}) → {currentStep.decision}
          </p>
        </div>
      )}
    </aside>
  );
}
