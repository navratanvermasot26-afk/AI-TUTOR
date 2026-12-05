import { AlertTriangle, Bot, Info, Loader2, User } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { TutorAction } from '../../shared/types';

export interface ChatMessage {
  id: string;
  role: 'tutor' | 'learner';
  text: string;
  action?: TutorAction;
  hintLevel?: 1 | 2 | null;
  misconception?: string | null;
}

interface TutorChatProps {
  messages: ChatMessage[];
  isLoading: boolean;
  fallbackMode: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
}

export function TutorChat({
  messages,
  isLoading,
  fallbackMode,
  errorMessage,
  onDismissError,
}: TutorChatProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isLoading]);

  return (
    <section
      aria-label="Tutor conversation"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
    >
      {fallbackMode && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Fallback mode (AI unavailable)</strong>
            <p className="mt-0.5 text-amber-800 dark:text-amber-300">
              Using the deterministic rule-based tutor while the Gemini provider is unavailable or over quota. All turn, hint, and assessment rules remain active.
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 font-semibold underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded px-1"
          >
            Dismiss
          </button>
        </div>
      )}

      <div
        aria-live="polite"
        aria-relevant="additions"
        className="flex min-h-[240px] max-h-[440px] flex-col gap-3 overflow-y-auto pr-1"
      >
        {messages.map((msg) => {
          const isTutor = msg.role === 'tutor';
          return (
            <div
              key={msg.id}
              className={`animate-message-in flex gap-2.5 ${
                isTutor ? 'items-start' : 'items-start flex-row-reverse'
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  isTutor
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
                aria-hidden="true"
              >
                {isTutor ? (
                  <Bot className="h-4 w-4" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </div>

              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  isTutor
                    ? 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100'
                    : 'bg-indigo-600 text-white dark:bg-indigo-500'
                }`}
              >
                {isTutor && (msg.hintLevel || msg.action === 'clarify' || msg.action === 'redirect') && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    {msg.hintLevel && (
                      <span className="inline-flex items-center rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                        Hint {msg.hintLevel} of 2
                      </span>
                    )}
                    {msg.action === 'clarify' && (
                      <span className="inline-flex items-center rounded bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                        Clarifying Question
                      </span>
                    )}
                    {msg.action === 'redirect' && (
                      <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        Stay on Topic
                      </span>
                    )}
                    {msg.misconception && (
                      <span className="inline-flex items-center rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        Gap: {msg.misconception}
                      </span>
                    )}
                  </div>
                )}

                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div
            role="status"
            className="flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Evaluating your trace…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}
