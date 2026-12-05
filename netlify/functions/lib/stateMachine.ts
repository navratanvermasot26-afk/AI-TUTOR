import { MAX_CLARIFICATIONS, MAX_HINTS, MAX_TURNS } from '../../../shared/conceptCard';
import type {
  AssessmentSummary,
  EvaluationResult,
  RunState,
  TurnHistoryEntry,
  TutorAction,
  UnderstandingLabel,
} from '../../../shared/types';

export interface TransitionDecision {
  action: TutorAction;
  hintLevel: 1 | 2 | null;
  nextTurn: number;
  nextHintsGiven: number;
  nextClarificationUsed: boolean;
  nextStatus: 'active' | 'completed';
  showReferenceSolution: boolean;
  assessment: AssessmentSummary | null;
}

export function createInitialRunState(runId: string, now = Date.now()): RunState {
  return {
    runId,
    turn: 0,
    hintsGiven: 0,
    clarificationUsed: false,
    history: [],
    status: 'active',
    createdAt: now,
  };
}

/**
 * Computes the deterministic Understanding Label from run outcome and hints used.
 * Neutral clarification never lowers the level.
 */
export function computeUnderstandingLabel(
  outcome: 'solved' | 'solution_revealed',
  hintsGiven: number,
): UnderstandingLabel {
  if (outcome === 'solution_revealed') {
    return 'Getting Started';
  }
  return hintsGiven === 0 ? 'Demonstrated Understanding' : 'Developing';
}

function pickNextStepForGap(
  misconception: string | null,
  missingElements: string[],
): string {
  const joined = `${misconception ?? ''} ${missingElements.join(' ')}`.toLowerCase();

  if (joined.includes('linear')) {
    return 'Practice halving the search range using mid = floor((low + high) / 2) instead of checking elements sequentially.';
  }
  if (joined.includes('mid') && (joined.includes('calc') || joined.includes('formula') || joined.includes('floor'))) {
    return 'Practice computing mid = floor((low + high) / 2) across a few index pairs like (0, 8), (5, 8), and (5, 5).';
  }
  if (joined.includes('low') || joined.includes('high') || joined.includes('update') || joined.includes('off-by-one') || joined.includes('bound')) {
    return 'Practice updating boundaries with low = mid + 1 when arr[mid] < target and high = mid - 1 when arr[mid] > target.';
  }
  if (joined.includes('sort')) {
    return 'Review why Binary Search requires a sorted ascending array before discarding half of the search range.';
  }
  if (joined.includes('count') || joined.includes('inspect') || joined.includes('iteration')) {
    return 'Trace a 7-element sorted array and explicitly record low, high, mid, arr[mid], and the number of mid inspections.';
  }
  return 'Trace Binary Search on a 7-element sorted array, writing out initial low/high, each mid and arr[mid], boundary updates, and total inspections.';
}

export function buildAssessment(
  outcome: 'solved' | 'solution_revealed',
  hintsGiven: number,
  clarificationUsed: boolean,
  history: readonly TurnHistoryEntry[],
  currentEval: EvaluationResult,
): AssessmentSummary {
  const label = computeUnderstandingLabel(outcome, hintsGiven);

  const priorGaps = history
    .map((h) => h.misconception)
    .filter((m): m is string => Boolean(m && m.trim().length > 0));

  const latestGap =
    currentEval.misconception && currentEval.misconception.trim().length > 0
      ? currentEval.misconception.trim()
      : priorGaps[priorGaps.length - 1] ?? null;

  if (outcome === 'solved') {
    if (hintsGiven === 0) {
      const clarNote = clarificationUsed
        ? ' after answering one neutral clarifying prompt'
        : '';
      return {
        label,
        reason: `You traced the full Binary Search on [3..56] for target 31${clarNote} without hints, identifying bounds, mid sequence (4, 6, 5), boundary updates, and final index 5 in 3 inspections.`,
        nextStep:
          'Trace a search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for an absent target (such as 25) to verify how low > high causes termination.',
      };
    }

    const gapContext = latestGap
      ? ` after resolving an earlier gap (${latestGap})`
      : ' after working through the guided hint(s)';
    return {
      label,
      reason: `You arrived at the complete trace (mid sequence 4, 6, 5, final index 5, 3 inspections)${gapContext} using ${hintsGiven} hint${hintsGiven === 1 ? '' : 's'}.`,
      nextStep: pickNextStepForGap(latestGap, currentEval.missing_elements),
    };
  }

  // outcome === 'solution_revealed'
  if (currentEval.verdict === 'solution_request') {
    return {
      label,
      reason:
        'You requested the worked solution before completing the full Binary Search trace independently.',
      nextStep:
        'Re-trace the array [3, 8, 12, 17, 23, 31, 38, 42, 56] for a different target (such as 12) without looking at the table.',
    };
  }

  const missingSummary =
    currentEval.missing_elements.length > 0
      ? `Missing elements included: ${currentEval.missing_elements.slice(0, 3).join(', ')}.`
      : 'The full iteration trace (mid sequence 4, 6, 5, boundary updates, and index 5) was not completed within 3 turns.';
  const misconceptionNote = latestGap ? ` Observed gap: ${latestGap}.` : '';

  return {
    label,
    reason: `The worked solution was revealed after 3 turns.${misconceptionNote} ${missingSummary}`.trim(),
    nextStep: pickNextStepForGap(latestGap, currentEval.missing_elements),
  };
}

/**
 * Pure deterministic transition function.
 * Enforces all turn, hint, clarification, redirect, solution, and label rules.
 */
export function decideNextTransition(
  state: RunState,
  evaluation: EvaluationResult,
): TransitionDecision {
  if (state.status !== 'active' || state.turn >= MAX_TURNS) {
    throw new Error('Cannot transition a completed run.');
  }

  const nextTurn = state.turn + 1;
  const { verdict, needs_clarification } = evaluation;

  // 1. Explicit solution request (Show Solution button or "Show me the answer")
  if (verdict === 'solution_request') {
    return {
      action: 'solution',
      hintLevel: null,
      nextTurn,
      nextHintsGiven: state.hintsGiven,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'completed',
      showReferenceSolution: true,
      assessment: buildAssessment(
        'solution_revealed',
        state.hintsGiven,
        state.clarificationUsed,
        state.history,
        evaluation,
      ),
    };
  }

  // 2. Correct answer at any active turn
  if (verdict === 'correct') {
    return {
      action: 'summary',
      hintLevel: null,
      nextTurn,
      nextHintsGiven: state.hintsGiven,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'completed',
      showReferenceSolution: false,
      assessment: buildAssessment(
        'solved',
        state.hintsGiven,
        state.clarificationUsed,
        state.history,
        evaluation,
      ),
    };
  }

  // 3. Turn 3 reached without a correct answer -> reveal solution & end run
  if (nextTurn >= MAX_TURNS) {
    return {
      action: 'solution',
      hintLevel: null,
      nextTurn,
      nextHintsGiven: state.hintsGiven,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'completed',
      showReferenceSolution: true,
      assessment: buildAssessment(
        'solution_revealed',
        state.hintsGiven,
        state.clarificationUsed,
        state.history,
        evaluation,
      ),
    };
  }

  // 4. Empty, off-topic, or prompt-injection on Turn 1 or Turn 2 -> brief redirect, no hint consumed
  if (verdict === 'empty' || verdict === 'off_topic' || verdict === 'injection') {
    return {
      action: 'redirect',
      hintLevel: null,
      nextTurn,
      nextHintsGiven: state.hintsGiven,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'active',
      showReferenceSolution: false,
      assessment: null,
    };
  }

  // 5. Partial or incorrect on Turn 1 -> one neutral clarification if essential info missing, else Hint 1
  if (
    nextTurn === 1 &&
    needs_clarification &&
    !state.clarificationUsed &&
    MAX_CLARIFICATIONS > 0
  ) {
    return {
      action: 'clarify',
      hintLevel: null,
      nextTurn,
      nextHintsGiven: state.hintsGiven,
      nextClarificationUsed: true,
      nextStatus: 'active',
      showReferenceSolution: false,
      assessment: null,
    };
  }

  // 6. Determine applicable hint (Hint 1 or Hint 2)
  // Rule: if clarification was used in Turn 1, only Hint 1 may be given in the whole run.
  if (state.hintsGiven === 0 && state.hintsGiven < MAX_HINTS) {
    return {
      action: 'hint1',
      hintLevel: 1,
      nextTurn,
      nextHintsGiven: 1,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'active',
      showReferenceSolution: false,
      assessment: null,
    };
  }

  if (state.hintsGiven === 1 && !state.clarificationUsed && state.hintsGiven < MAX_HINTS) {
    return {
      action: 'hint2',
      hintLevel: 2,
      nextTurn,
      nextHintsGiven: 2,
      nextClarificationUsed: state.clarificationUsed,
      nextStatus: 'active',
      showReferenceSolution: false,
      assessment: null,
    };
  }

  // Defensive fallback if counters ever hit cap before Turn 3
  return {
    action: 'hint1',
    hintLevel: 1,
    nextTurn,
    nextHintsGiven: Math.min(state.hintsGiven, MAX_HINTS),
    nextClarificationUsed: state.clarificationUsed,
    nextStatus: 'active',
    showReferenceSolution: false,
    assessment: null,
  };
}

export function applyTransitionToState(
  state: RunState,
  userMessage: string,
  evaluation: EvaluationResult,
  decision: TransitionDecision,
  tutorMessage: string,
): RunState {
  const entry: TurnHistoryEntry = {
    turn: decision.nextTurn,
    userMessage: userMessage.slice(0, 400),
    verdict: evaluation.verdict,
    action: decision.action,
    tutorMessage: tutorMessage.slice(0, 600),
    misconception: evaluation.misconception,
  };

  return {
    ...state,
    turn: decision.nextTurn,
    hintsGiven: decision.nextHintsGiven,
    clarificationUsed: decision.nextClarificationUsed,
    status: decision.nextStatus,
    history: [...state.history, entry],
  };
}
