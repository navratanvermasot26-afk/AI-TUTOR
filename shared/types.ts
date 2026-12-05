export type Verdict =
  | 'correct'
  | 'partial'
  | 'incorrect'
  | 'off_topic'
  | 'empty'
  | 'injection'
  | 'solution_request';

export type TutorAction =
  | 'clarify'
  | 'hint1'
  | 'hint2'
  | 'redirect'
  | 'solution'
  | 'summary';

export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export type RunStatus = 'active' | 'completed';

export interface ReferenceStep {
  iter: number;
  low: number;
  high: number;
  mid: number;
  arrMid: number;
  decision: string;
}

export interface TurnHistoryEntry {
  turn: number;
  userMessage: string;
  verdict: Verdict;
  action: TutorAction;
  tutorMessage: string;
  misconception: string | null;
}

export interface RunState {
  runId: string;
  turn: number;
  hintsGiven: number;
  clarificationUsed: boolean;
  history: TurnHistoryEntry[];
  status: RunStatus;
  createdAt: number;
}

export interface EvaluationResult {
  verdict: Verdict;
  missing_elements: string[];
  misconception: string | null;
  needs_clarification: boolean;
  tutor_message: string;
}

export interface AssessmentSummary {
  label: UnderstandingLabel;
  reason: string;
  nextStep: string;
}

export interface TutorApiRequest {
  action: 'init' | 'submit' | 'show_solution';
  message?: string;
  stateToken?: string;
}

export interface TutorApiResponse {
  stateToken: string;
  state: {
    runId: string;
    turn: number;
    maxTurns: number;
    hintsGiven: number;
    maxHints: number;
    clarificationUsed: boolean;
    status: RunStatus;
  };
  lastAction?: TutorAction;
  hintLevel?: 1 | 2 | null;
  tutorMessage?: string;
  verdict?: Verdict;
  misconception?: string | null;
  assessment?: AssessmentSummary | null;
  showReferenceSolution?: boolean;
  referenceSteps?: readonly ReferenceStep[];
  fallbackMode: boolean;
}
