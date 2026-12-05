import { useCallback, useEffect, useState } from 'react';
import { MAX_HINTS, MAX_TURNS } from '../shared/conceptCard';
import type {
  AssessmentSummary,
  ReferenceStep,
  RunStatus,
} from '../shared/types';
import {
  initRun,
  requestSolution,
  submitLearnerMessage,
} from './api/tutorClient';
import { Composer } from './components/Composer';
import { PracticeCard } from './components/PracticeCard';
import { ProgressHeader } from './components/ProgressHeader';
import { SummaryPanel } from './components/SummaryPanel';
import { type ChatMessage, TutorChat } from './components/TutorChat';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'tutor',
  text: 'Welcome! Walk me through how Binary Search finds 31 in the sorted array shown on the left. Include your initial low/high indices, each mid index and arr[mid] value, how low or high updates, the final index, and how many middle elements were inspected.',
};

function getInitialTheme(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem('tdt-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);
  const [stateToken, setStateToken] = useState<string>('');
  const [turn, setTurn] = useState<number>(0);
  const [hintsGiven, setHintsGiven] = useState<number>(0);
  const [clarificationUsed, setClarificationUsed] = useState<boolean>(false);
  const [status, setStatus] = useState<RunStatus>('active');
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [draft, setDraft] = useState<string>('');
  const [assessment, setAssessment] = useState<AssessmentSummary | null>(null);
  const [referenceSteps, setReferenceSteps] = useState<
    readonly ReferenceStep[] | undefined
  >(undefined);
  const [visualStepIndex, setVisualStepIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('tdt-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const startNewRun = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await initRun();
      setStateToken(res.stateToken);
      setTurn(res.state.turn);
      setHintsGiven(res.state.hintsGiven);
      setClarificationUsed(res.state.clarificationUsed);
      setStatus(res.state.status);
      setFallbackMode(res.fallbackMode);
      setAssessment(null);
      setReferenceSteps(undefined);
      setVisualStepIndex(0);
      setDraft('');
      setMessages([
        {
          ...WELCOME_MESSAGE,
          id: `welcome-${res.state.runId}`,
        },
      ]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to initialize tutoring session.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void startNewRun();
  }, [startNewRun]);

  const handleSubmit = async () => {
    if (!stateToken || status !== 'active' || isLoading) return;

    const submittedText = draft;
    const learnerDisplay =
      submittedText.trim().length > 0 ? submittedText.trim() : '(Empty submission)';

    const learnerMsg: ChatMessage = {
      id: `learner-${Date.now()}`,
      role: 'learner',
      text: learnerDisplay,
    };

    setMessages((prev) => [...prev, learnerMsg]);
    setDraft('');
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await submitLearnerMessage(stateToken, submittedText);
      setStateToken(res.stateToken);
      setTurn(res.state.turn);
      setHintsGiven(res.state.hintsGiven);
      setClarificationUsed(res.state.clarificationUsed);
      setStatus(res.state.status);
      setFallbackMode(res.fallbackMode);

      if (res.tutorMessage) {
        setMessages((prev) => [
          ...prev,
          {
            id: `tutor-${res.state.turn}-${Date.now()}`,
            role: 'tutor',
            text: res.tutorMessage!,
            action: res.lastAction,
            hintLevel: res.hintLevel ?? null,
            misconception: res.misconception ?? null,
          },
        ]);
      }

      if (res.assessment) {
        setAssessment(res.assessment);
      }
      if (res.showReferenceSolution && res.referenceSteps) {
        setReferenceSteps(res.referenceSteps);
        setVisualStepIndex(0);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to submit your answer.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleShowSolution = async () => {
    if (!stateToken || status !== 'active' || isLoading) return;

    const learnerMsg: ChatMessage = {
      id: `learner-sol-${Date.now()}`,
      role: 'learner',
      text: 'Show me the worked solution.',
    };
    setMessages((prev) => [...prev, learnerMsg]);
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await requestSolution(stateToken);
      setStateToken(res.stateToken);
      setTurn(res.state.turn);
      setHintsGiven(res.state.hintsGiven);
      setClarificationUsed(res.state.clarificationUsed);
      setStatus(res.state.status);
      setFallbackMode(res.fallbackMode);

      if (res.tutorMessage) {
        setMessages((prev) => [
          ...prev,
          {
            id: `tutor-sol-${Date.now()}`,
            role: 'tutor',
            text: res.tutorMessage!,
            action: res.lastAction,
          },
        ]);
      }
      if (res.assessment) {
        setAssessment(res.assessment);
      }
      if (res.referenceSteps) {
        setReferenceSteps(res.referenceSteps);
        setVisualStepIndex(0);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to load worked solution.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const showVisualizer = Boolean(
    status === 'completed' && referenceSteps && referenceSteps.length > 0,
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <ProgressHeader
        turn={turn}
        maxTurns={MAX_TURNS}
        hintsGiven={hintsGiven}
        maxHints={MAX_HINTS}
        clarificationUsed={clarificationUsed}
        status={status}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:py-6">
        <div className="lg:col-span-5">
          <PracticeCard
            showVisualizer={showVisualizer}
            visualStepIndex={visualStepIndex}
            onChangeVisualStep={setVisualStepIndex}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <TutorChat
            messages={messages}
            isLoading={isLoading}
            fallbackMode={fallbackMode}
            errorMessage={errorMessage}
            onDismissError={() => setErrorMessage(null)}
          />

          <Composer
            value={draft}
            onChange={setDraft}
            onSubmit={handleSubmit}
            onShowSolution={handleShowSolution}
            disabled={status !== 'active' || !stateToken}
            isLoading={isLoading}
            turn={turn}
            maxTurns={MAX_TURNS}
          />

          {status === 'completed' && assessment && (
            <SummaryPanel
              assessment={assessment}
              referenceSteps={referenceSteps}
              onStartNewRun={startNewRun}
              isLoading={isLoading}
            />
          )}
        </div>
      </main>
    </div>
  );
}
