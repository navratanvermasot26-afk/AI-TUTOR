import { Award, Compass, RotateCcw } from "lucide-react";
import { REFERENCE_STEPS, REFERENCE_SUMMARY_TEXT } from "../../shared/conceptCard.ts";
import type { SummaryOutcome, UnderstandingLabel } from "../../shared/types.ts";

interface SummaryPanelProps {
  summary: SummaryOutcome;
  onStartNewRun: () => void;
}

function getBadgeClasses(label: UnderstandingLabel): string {
  switch (label) {
    case "Demonstrated Understanding":
      return "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200";
    case "Developing":
      return "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200";
    case "Getting Started":
      return "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200";
  }
}

export function SummaryPanel({ summary, onStartNewRun }: SummaryPanelProps) {
  return (
    <section
      aria-label="Run summary"
      className="animate-message-in rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Session Summary
          </h2>
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${getBadgeClasses(
            summary.label
          )}`}
        >
          {summary.label}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {summary.reason}
      </p>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
        <Compass className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>{summary.nextStep}</p>
      </div>

      {summary.showReferenceTable && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Reference Solution Trace
          </h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[460px] border-collapse text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Iter
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Low
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    High
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Mid
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Arr[Mid]
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {REFERENCE_STEPS.map((row) => (
                  <tr
                    key={row.iter}
                    className="bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <td className="px-3 py-2 font-mono">{row.iter}</td>
                    <td className="px-3 py-2 font-mono">{row.low}</td>
                    <td className="px-3 py-2 font-mono">{row.high}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{row.mid}</td>
                    <td className="px-3 py-2 font-mono">{row.arrMid}</td>
                    <td className="px-3 py-2">{row.decision}</td>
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
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-600 dark:focus-visible:outline-indigo-400"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Start New Run
        </button>
      </div>
    </section>
  );
}
