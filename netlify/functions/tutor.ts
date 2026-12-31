import { MAX_HINTS, MAX_TURNS } from "../../shared/conceptCard.ts";
import type {
  EvaluatorResult,
  RunState,
  TutorApiRequest,
  TutorApiResponse,
} from "../../shared/types.ts";
import { evaluateFallback, FALLBACK_BANNER, generateFallbackMessage } from "./lib/fallback.ts";
import {
  evaluateWithGemini,
  generateMessageWithGemini,
  type FetchLike,
} from "./lib/gemini.ts";
import {
  isExplicitSolutionRequest,
  isPromptInjection,
  sanitizeLearnerInput,
} from "./lib/security.ts";
import {
  applyTurn,
  buildSummaryOutcome,
  createInitialState,
  decideAction,
} from "./lib/stateMachine.ts";
import { signRunState, verifyRunState } from "./lib/stateToken.ts";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function handleTutorRequest(
  req: Request,
  deps?: { fetchImpl?: FetchLike }
): Promise<Response> {
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed. Use POST." });
  }

  let body: TutorApiRequest;
  try {
    body = (await req.json()) as TutorApiRequest;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON request body." });
  }

  let state: RunState;
  if (body.stateToken) {
    const verified = verifyRunState(body.stateToken);
    if (!verified.valid || !verified.state) {
      return jsonResponse(400, {
        error: verified.error ?? "Invalid or expired run state.",
      });
    }
    state = verified.state;
  } else {
    state = createInitialState();
  }

  if (state.status === "completed" || state.turn >= MAX_TURNS) {
    return jsonResponse(400, {
      error: "This run has already ended. Click Start New Run to begin again.",
    });
  }

  const requestSolution = Boolean(body.requestSolution);
  const sanitizedInput = sanitizeLearnerInput(body.message ?? "");
  const effectiveLearnerMessage = requestSolution
    ? sanitizedInput || "Show me the answer"
    : sanitizedInput;

  let evaluation: EvaluatorResult;
  let fallbackMode = false;

  // Deterministic pre-checks for empty, injection, and explicit solution request
  if (requestSolution) {
    evaluation = {
      verdict: "solution_request",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  } else if (!sanitizedInput) {
    evaluation = {
      verdict: "empty",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  } else if (isPromptInjection(sanitizedInput)) {
    evaluation = {
      verdict: "injection",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  } else if (isExplicitSolutionRequest(sanitizedInput)) {
    evaluation = {
      verdict: "solution_request",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  } else {
    try {
      evaluation = await evaluateWithGemini(sanitizedInput, state, deps?.fetchImpl);
      // Guard against model misclassifying an injection as solution_request
      if (evaluation.verdict === "solution_request" && isPromptInjection(sanitizedInput)) {
        evaluation.verdict = "injection";
      }
    } catch (err) {
      console.error("Gemini evaluation failed; using fallback mode.", err);
      fallbackMode = true;
      evaluation = evaluateFallback(sanitizedInput);
    }
  }

  const action = decideAction(state, evaluation, { requestSolution });

  let tutorMessage: string;
  if (fallbackMode) {
    tutorMessage = generateFallbackMessage(action, evaluation, state);
  } else {
    try {
      tutorMessage = await generateMessageWithGemini(
        action,
        evaluation,
        state,
        effectiveLearnerMessage,
        deps?.fetchImpl
      );
    } catch (err) {
      console.error("Gemini message generation failed; using fallback mode.", err);
      fallbackMode = true;
      tutorMessage = generateFallbackMessage(action, evaluation, state);
    }
  }

  const nextState = applyTurn(
    state,
    effectiveLearnerMessage,
    evaluation,
    action,
    tutorMessage
  );
  const nextToken = signRunState(nextState);
  const summary = buildSummaryOutcome(
    nextState,
    action,
    evaluation.missing_elements,
    evaluation.misconception
  );

  const hintLevel = action === "hint1" ? 1 : action === "hint2" ? 2 : null;

  const responsePayload: TutorApiResponse = {
    stateToken: nextToken,
    turn: nextState.turn,
    maxTurns: MAX_TURNS,
    hintsGiven: nextState.hintsGiven,
    maxHints: MAX_HINTS,
    clarificationUsed: nextState.clarificationUsed,
    status: nextState.status,
    action,
    hintLevel,
    tutorMessage,
    misconception: evaluation.misconception,
    fallbackMode,
    fallbackBanner: fallbackMode ? FALLBACK_BANNER : null,
    summary,
  };

  return jsonResponse(200, responsePayload);
}

export default async function handler(req: Request): Promise<Response> {
  return handleTutorRequest(req);
}
