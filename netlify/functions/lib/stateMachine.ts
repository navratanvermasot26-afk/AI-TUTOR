import crypto from "node:crypto";
import { MAX_HINTS, MAX_TURNS } from "../../../shared/conceptCard.ts";
import type {
  EvaluatorResult,
  RunState,
  SummaryOutcome,
  TutorAction,
  UnderstandingLabel,
} from "../../../shared/types.ts";

export function createInitialState(nowMs: number = Date.now()): RunState {
  return {
    runId: crypto.randomUUID(),
    turn: 0,
    hintsGiven: 0,
    clarificationUsed: false,
    history: [],
    status: "active",
    issuedAt: nowMs,
  };
}

export function decideAction(
  state: RunState,
  evaluation: EvaluatorResult,
  options?: { requestSolution?: boolean }
): TutorAction {
  if (state.status === "completed" || state.turn >= MAX_TURNS) {
    throw new Error("Run has already ended.");
  }

  const nextTurn = state.turn + 1;

  if (options?.requestSolution || evaluation.verdict === "solution_request") {
    return "solution";
  }

  if (evaluation.verdict === "correct") {
    return "summary";
  }

  // Turn 3 ends the run: if not correct, reveal the reference solution
  if (nextTurn >= MAX_TURNS) {
    return "solution";
  }

  if (
    evaluation.verdict === "empty" ||
    evaluation.verdict === "off_topic" ||
    evaluation.verdict === "injection"
  ) {
    return "redirect";
  }

  // Turn 1: neutral clarification if essential info is missing and not yet used
  if (nextTurn === 1 && evaluation.needs_clarification && !state.clarificationUsed) {
    return "clarify";
  }

  // Hint progression (max 2 hints; if clarification was used, max 1 hint total)
  if (state.hintsGiven === 0) {
    return "hint1";
  }

  if (!state.clarificationUsed && state.hintsGiven < MAX_HINTS) {
    return "hint2";
  }

  // Fallback safeguard if counters are already at cap before Turn 3
  return "solution";
}

export function applyTurn(
  state: RunState,
  learnerMessage: string,
  evaluation: EvaluatorResult,
  action: TutorAction,
  tutorMessage: string,
  nowMs: number = Date.now()
): RunState {
  if (state.status === "completed" || state.turn >= MAX_TURNS) {
    throw new Error("Run has already ended.");
  }

  const nextTurn = state.turn + 1;
  const nextHints =
    action === "hint1" || action === "hint2"
      ? Math.min(MAX_HINTS, state.hintsGiven + 1)
      : state.hintsGiven;
  const nextClarificationUsed = state.clarificationUsed || action === "clarify";
  const nextStatus = action === "summary" || action === "solution" ? "completed" : "active";

  return {
    runId: state.runId,
    turn: nextTurn,
    hintsGiven: nextHints,
    clarificationUsed: nextClarificationUsed,
    history: [
      ...state.history,
      {
        turn: nextTurn,
        learnerMessage,
        verdict: evaluation.verdict,
        action,
        tutorMessage,
        misconception: evaluation.misconception,
      },
    ],
    status: nextStatus,
    issuedAt: nowMs,
  };
}

export function computeUnderstandingLabel(
  hintsGiven: number,
  finalAction: TutorAction
): UnderstandingLabel {
  if (finalAction === "summary") {
    return hintsGiven === 0 ? "Demonstrated Understanding" : "Developing";
  }
  return "Getting Started";
}

export function buildSummaryOutcome(
  nextState: RunState,
  finalAction: TutorAction,
  missingElements: string[],
  misconception: string | null
): SummaryOutcome | null {
  if (nextState.status !== "completed") {
    return null;
  }

  const label = computeUnderstandingLabel(nextState.hintsGiven, finalAction);

  if (label === "Demonstrated Understanding") {
    const clarifiedNote = nextState.clarificationUsed
      ? " after a brief neutral clarification"
      : "";
    return {
      label,
      reason: `You accurately traced Binary Search from initial bounds (low = 0, high = 8) through mids 4, 6, and 5 to find 31 in 3 inspections${clarifiedNote}, without needing any hints.`,
      nextStep:
        "Next step: Trace Binary Search on the same array for a target that is absent (for example, 25) to see how the loop terminates when low > high.",
      showReferenceTable: false,
    };
  }

  if (label === "Developing") {
    const hintWord = nextState.hintsGiven === 1 ? "1 hint" : `${nextState.hintsGiven} hints`;
    return {
      label,
      reason: `You reached the complete Binary Search trace (mids 4, 6, 5; target 31 at index 5) after ${hintWord}, showing you can apply the midpoint and range-narrowing rules once guided.`,
      nextStep:
        "Next step: Practice computing low, high, and mid updates from scratch without hints, paying special attention to setting low = mid + 1 or high = mid - 1.",
      showReferenceTable: false,
    };
  }

  // Getting Started (solution revealed)
  const gapDetails =
    misconception ??
    (missingElements.length > 0
      ? `missing ${missingElements.slice(0, 2).join(" and ")}`
      : "the full midpoint sequence and low/high bound updates were not yet completed");

  return {
    label,
    reason: `The worked solution was needed to complete the trace; the main gap observed was ${gapDetails}.`,
    nextStep:
      "Next step: Review each row of the reference table and practice calculating mid = floor((low + high) / 2) and updating low = mid + 1 or high = mid - 1 on paper.",
    showReferenceTable: true,
  };
}
