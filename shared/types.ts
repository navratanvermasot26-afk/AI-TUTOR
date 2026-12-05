export type Verdict =
  | "correct"
  | "partial"
  | "incorrect"
  | "off_topic"
  | "empty"
  | "injection"
  | "solution_request";

export type TutorAction =
  | "clarify"
  | "hint1"
  | "hint2"
  | "redirect"
  | "solution"
  | "summary";

export type RunStatus = "active" | "completed";

export type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

export interface ConversationTurn {
  turn: number;
  learnerMessage: string;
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
  history: ConversationTurn[];
  status: RunStatus;
  issuedAt: number;
}

export interface EvaluatorResult {
  verdict: Verdict;
  missing_elements: string[];
  misconception: string | null;
  needs_clarification: boolean;
  tutor_message: string;
}

export interface SummaryOutcome {
  label: UnderstandingLabel;
  reason: string;
  nextStep: string;
  showReferenceTable: boolean;
}

export interface TutorApiRequest {
  message: string;
  stateToken?: string | null;
  requestSolution?: boolean;
}

export interface TutorApiResponse {
  stateToken: string;
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
  clarificationUsed: boolean;
  status: RunStatus;
  action: TutorAction;
  hintLevel: 1 | 2 | null;
  tutorMessage: string;
  misconception: string | null;
  fallbackMode: boolean;
  fallbackBanner: string | null;
  summary: SummaryOutcome | null;
}
