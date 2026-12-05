import { Award, ArrowRight, RotateCcw } from 'lucide-react';
import { REFERENCE_SUMMARY_TEXT } from '../../shared/conceptCard';
import type { AssessmentSummary, ReferenceStep, UnderstandingLabel } from '../../shared/types';

interface SummaryPanelProps {
  assessment: AssessmentSummary;
  referenceSteps?: readonly ReferenceStep[];
  onStartNewRun: () => void;
  isLoading: boolean;
}

const BADGE_STYLES: Record<UnderstandingLabel, string> = {
  'Demonstrated Understanding':
    'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
  Developing:
    'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200',
  'Getting Started':
    'border-sky-300 bg-sky-100 text-sky-900 dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200',
};

export function SummaryPanel({
  assessment,
  referenceSteps,
  onStartNewRun,
  isLoading,
}: SummaryPanelProps) {
  return (
    <section
      aria-label="Run summary and assessment"
      className="animate-message-in rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Session Summary
          </h2>
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
            BADGE_STYLES[assessment.label]
          }`}
        >
          {assessment.label}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-sm">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Evidence
          </h3>
          <p className="mt-1 text-slate-800 dark:text-slate-200">{assessment.reason}</p>
        </div>

        <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-900 dark:text-indigo-200">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            Recommended Next Step
          </h3>
          <p className="mt-1 text-sm text-indigo-950 dark:text-indigo-100">
            {assessment.nextStep}
          </p>
        </div>
      </div>

      {referenceSteps && referenceSteps.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Reference Solution Trace
          </h3>
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[420px] border-collapse text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Iter</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Low</th>
                  <th scope="col" className="px-3 py-2 font-semibold">High</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Mid</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Arr[Mid]</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-slate-800 dark:divide-slate-800 dark:text-slate-200">
                {referenceSteps.map((step) => (
                  <tr key={step.iter} className="bg-white dark:bg-slate-900">
                    <td className="px-3 py-2">{step.iter}</td>
                    <td className="px-3 py-2">{step.low}</td>
                    <td className="px-3 py-2">{step.high}</td>
                    <td className="px-3 py-2 font-bold text-indigo-700 dark:text-indigo-300">
                      {step.mid}
                    </td>
                    <td className="px-3 py-2">{step.arrMid}</td>
                    <td className="px-3 py-2 font-sans">{step.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            {REFERENCE_SUMMARY_TEXT}
          </p>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onStartNewRun}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Start New Run
        </button>
      </div>
    </section>
  );
}
