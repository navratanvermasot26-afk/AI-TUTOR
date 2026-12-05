import { useEffect, useState } from "react";
import { MAX_HINTS, MAX_TURNS } from "../shared/conceptCard.ts";
import type { RunStatus, SummaryOutcome } from "../shared/types.ts";
import { sendTutorTurn } from "./api/tutorClient.ts";
import { Composer } from "./components/Composer.tsx";
import { PracticeCard } from "./components/PracticeCard.tsx";
import { ProgressHeader } from "./components/ProgressHeader.tsx";
import { SummaryPanel } from "./components/SummaryPanel.tsx";
import { TutorChat, type ChatEntry } from "./components/TutorChat.tsx";

const INITIAL_TUTOR_MESSAGE: ChatEntry = {
  id: "welcome",
  role: "tutor",
  text: "Walk me through how Binary Search finds 31 in the array shown. Include your initial low and high, each mid index and value, how low or high change, the final index, and how many middle elements were inspected.",
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [turn, setTurn] = useState<number>(0);
  const [hintsGiven, setHintsGiven] = useState<number>(0);
  const [status, setStatus] = useState<RunStatus>("active");
  const [messages, setMessages] = useState<ChatEntry[]>([INITIAL_TUTOR_MESSAGE]);
  const [inputValue, setInputValue] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackBanner, setFallbackBanner] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryOutcome | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [darkMode]);

  async function submitTurn(options: { requestSolution?: boolean } = {}) {
    if (status === "completed" || loading) return;

    const isSolutionReq = Boolean(options.requestSolution);
    const displayText = isSolutionReq
      ? "Show me the solution"
      : inputValue.trim() || "(empty response)";

    setErrorMessage(null);
    setLoading(true);

    const learnerEntry: ChatEntry = {
      id: `learner-${Date.now()}-${Math.random()}`,
      role: "learner",
      text: displayText,
    };
    setMessages((prev) => [...prev, learnerEntry]);
    if (!isSolutionReq) {
      setInputValue("");
    }

    try {
      const res = await sendTutorTurn({
        message: isSolutionReq ? "Show me the answer" : inputValue,
        stateToken,
        requestSolution: isSolutionReq,
      });

      setStateToken(res.stateToken);
      setTurn(res.turn);
      setHintsGiven(res.hintsGiven);
      setStatus(res.status);
      setFallbackBanner(res.fallbackBanner);
      setSummary(res.summary);

      const tutorEntry: ChatEntry = {
        id: `tutor-${Date.now()}-${Math.random()}`,
        role: "tutor",
        text: res.tutorMessage,
        action: res.action,
        hintLevel: res.hintLevel,
        misconception: res.misconception,
      };
      setMessages((prev) => [...prev, tutorEntry]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to reach the tutor service."
      );
      // Roll back the optimistic learner bubble on transport/validation failure
      setMessages((prev) => prev.filter((m) => m.id !== learnerEntry.id));
    } finally {
      setLoading(false);
    }
  }

  function handleStartNewRun() {
    setStateToken(null);
    setTurn(0);
    setHintsGiven(0);
    setStatus("active");
    setMessages([INITIAL_TUTOR_MESSAGE]);
    setInputValue("");
    setLoading(false);
    setErrorMessage(null);
    setFallbackBanner(null);
    setSummary(null);
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <ProgressHeader
        turn={turn}
        maxTurns={MAX_TURNS}
        hintsGiven={hintsGiven}
        maxHints={MAX_HINTS}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        fallbackBanner={fallbackBanner}
        errorMessage={errorMessage}
      />

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-5">
          <PracticeCard
            status={status}
            turn={turn}
            maxTurns={MAX_TURNS}
            hintsGiven={hintsGiven}
            maxHints={MAX_HINTS}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <TutorChat messages={messages} loading={loading} />

          <Composer
            value={inputValue}
            onChange={setInputValue}
            onSubmit={() => submitTurn()}
            onShowSolution={() => submitTurn({ requestSolution: true })}
            disabled={status === "completed"}
            loading={loading}
          />

          {summary && (
            <SummaryPanel summary={summary} onStartNewRun={handleStartNewRun} />
          )}
        </div>
      </main>
    </div>
  );
}
