import { ChevronLeft, ChevronRight, Target } from 'lucide-react';
import {
  PRACTICE_ARRAY,
  PRACTICE_TARGET,
  REFERENCE_STEPS,
} from '../../shared/conceptCard';

interface PracticeCardProps {
  showVisualizer: boolean;
  visualStepIndex: number;
  onChangeVisualStep: (index: number) => void;
}

export function PracticeCard({
  showVisualizer,
  visualStepIndex,
  onChangeVisualStep,
}: PracticeCardProps) {
  const activeStep = showVisualizer ? REFERENCE_STEPS[visualStepIndex] : null;

  return (
    <aside
      aria-label="Practice problem"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5 lg:sticky lg:top-20"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
          Practice Problem
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
          <Target className="h-3.5 w-3.5" aria-hidden="true" />
          Target: {PRACTICE_TARGET}
        </span>
      </div>

      <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
        Sorted, zero-indexed array (<code className="font-mono text-xs">n = {PRACTICE_ARRAY.length}</code>):
      </p>

      {/* Array visualization with explicit index labels */}
      <div
        className="mt-3 grid grid-cols-9 gap-1 sm:gap-1.5"
        role="group"
        aria-label="Sorted array with zero-based indices"
      >
        {PRACTICE_ARRAY.map((value, idx) => {
          const isMid = activeStep?.mid === idx;
          const isInRange =
            activeStep ? idx >= activeStep.low && idx <= activeStep.high : true;

          const cellHighlight = isMid
            ? 'border-indigo-600 bg-indigo-600 text-white ring-2 ring-indigo-300 dark:border-indigo-400 dark:bg-indigo-500 dark:ring-indigo-800'
            : activeStep && !isInRange
              ? 'border-slate-200 bg-slate-100 text-slate-400 opacity-50 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-600'
              : 'border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

          const pointerTags: string[] = [];
          if (activeStep) {
            if (activeStep.low === idx) pointerTags.push('L');
            if (activeStep.mid === idx) pointerTags.push('M');
            if (activeStep.high === idx) pointerTags.push('H');
          }

          return (
            <div key={idx} className="flex flex-col items-center">
              <span
                className="mb-1 font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400 sm:text-xs"
                aria-hidden="true"
              >
                {idx}
              </span>
              <div
                className={`flex h-9 w-full items-center justify-center rounded-md border font-mono text-xs font-bold transition-all sm:h-10 sm:text-sm ${cellHighlight}`}
                aria-label={`Index ${idx}, value ${value}${
                  pointerTags.length > 0 ? `, pointers ${pointerTags.join(', ')}` : ''
                }`}
              >
                {value}
              </div>
              {activeStep && (
                <span className="mt-1 h-4 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                  {pointerTags.join('/')}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Checklist of what the learner's explanation must cover */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
          Your Explanation Must Include
        </h3>
        <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
          <li>Initial <code className="font-mono">low</code> and <code className="font-mono">high</code> indices</li>
          <li>Every <code className="font-mono">mid</code> index and <code className="font-mono">arr[mid]</code> value</li>
          <li>How <code className="font-mono">low</code> or <code className="font-mono">high</code> updates after each comparison</li>
          <li>Final index and number of middle elements inspected</li>
        </ul>
      </div>

      {/* Optional step-through visualizer shown only after run ends */}
      {showVisualizer && activeStep && (
        <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
              Step-Through Trace (Iter {activeStep.iter} of {REFERENCE_STEPS.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChangeVisualStep(Math.max(0, visualStepIndex - 1))}
                disabled={visualStepIndex === 0}
                aria-label="Previous trace step"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-indigo-200 bg-white text-indigo-800 disabled:opacity-40 hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeVisualStep(
                    Math.min(REFERENCE_STEPS.length - 1, visualStepIndex + 1),
                  )
                }
                disabled={visualStepIndex === REFERENCE_STEPS.length - 1}
                aria-label="Next trace step"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-indigo-200 bg-white text-indigo-800 disabled:opacity-40 hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <p className="mt-1.5 font-mono text-xs text-slate-800 dark:text-slate-200">
            low={activeStep.low}, high={activeStep.high}, mid={activeStep.mid}, arr[{activeStep.mid}]={activeStep.arrMid} → {activeStep.decision}
          </p>
        </div>
      )}
    </aside>
  );
}
