import { useEffect, useRef } from "react";
import { Bot, Sparkles, User } from "lucide-react";
import type { TutorAction } from "../../shared/types.ts";

export interface ChatEntry {
  id: string;
  role: "tutor" | "learner";
  text: string;
  action?: TutorAction;
  hintLevel?: 1 | 2 | null;
  misconception?: string | null;
}

interface TutorChatProps {
  messages: ChatEntry[];
  loading: boolean;
}

export function TutorChat({ messages, loading }: TutorChatProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  return (
    <section
      aria-label="Tutor conversation"
      className="flex min-h-[280px] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Socratic Tutor
        </h2>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="flex-1 space-y-3 overflow-y-auto p-4"
      >
        {messages.map((msg) => {
          const isTutor = msg.role === "tutor";
          return (
            <div
              key={msg.id}
              className={`animate-message-in flex gap-3 ${
                isTutor ? "justify-start" : "justify-end"
              }`}
            >
              {isTutor && (
                <div
                  aria-hidden="true"
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                >
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isTutor
                    ? "border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100"
                    : "bg-indigo-600 text-white dark:bg-indigo-500"
                }`}
              >
                {isTutor && (msg.hintLevel || msg.action === "clarify") && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    {msg.hintLevel && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Hint {msg.hintLevel} of 2
                      </span>
                    )}
                    {msg.action === "clarify" && (
                      <span className="inline-flex items-center rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900 dark:bg-sky-950 dark:text-sky-200">
                        Clarifying Question
                      </span>
                    )}
                    {msg.misconception && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Focus: {msg.misconception}
                      </span>
                    )}
                  </div>
                )}

                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>

              {!isTutor && (
                <div
                  aria-hidden="true"
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                >
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              <Bot className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </div>
            <span>Tutor is thinking...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </section>
  );
}
