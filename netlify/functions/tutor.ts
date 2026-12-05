import crypto from 'node:crypto';
import {
  MAX_HINTS,
  MAX_TURNS,
  REFERENCE_STEPS,
} from '../../shared/conceptCard';
import type {
  EvaluationResult,
  RunState,
  TutorApiRequest,
  TutorApiResponse,
} from '../../shared/types';
import { evaluateWithFallback, generateFallbackMessage } from './lib/fallback';
import {
  DEFAULT_MODEL_NAME,
  GeminiUnavailableError,
  evaluateWithGemini,
  generateTutorMessageWithGemini,
} from './lib/gemini';
import {
  containsAnswerLeak,
  detectPromptInjection,
  getSafeFallbackMessage,
  isLegitimateSolutionRequest,
  sanitizeLearnerInput,
} from './lib/security';
import {
  applyTransitionToState,
  createInitialRunState,
  decideNextTransition,
} from './lib/stateMachine';
import {
  StateTokenError,
  signRunState,
  verifyRunState,
} from './lib/stateToken';

export interface TutorEnv {
  GEMINI_API_KEY?: string;
  STATE_SECRET?: string;
  MODEL_NAME?: string;
}

export interface TutorDeps {
  fetchFn?: typeof fetch;
  now?: () => number;
  uuid?: () => string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function toPublicState(state: RunState): TutorApiResponse['state'] {
  return {
    runId: state.runId,
    turn: state.turn,
    maxTurns: MAX_TURNS,
    hintsGiven: state.hintsGiven,
    maxHints: MAX_HINTS,
    clarificationUsed: state.clarificationUsed,
    status: state.status,
  };
}

export async function handleTutorRequest(
  req: Request,
  env: TutorEnv = process.env,
  deps: TutorDeps = {},
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const stateSecret = env.STATE_SECRET?.trim();
  if (!stateSecret || stateSecret.length < 8) {
    return jsonResponse(
      { error: 'Server configuration error: STATE_SECRET is not set.' },
      500,
    );
  }

  let body: TutorApiRequest;
  try {
    body = (await req.json()) as TutorApiRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Request body must be a JSON object.' }, 400);
  }

  const now = deps.now ? deps.now() : Date.now();
  const uuid = deps.uuid ?? (() => crypto.randomUUID());
  const geminiApiKey = env.GEMINI_API_KEY?.trim() || '';
  const modelName = env.MODEL_NAME?.trim() || DEFAULT_MODEL_NAME;

  if (body.action === 'init') {
    const initialState = createInitialRunState(uuid(), now);
    const stateToken = signRunState(initialState, stateSecret, now);
    const response: TutorApiResponse = {
      stateToken,
      state: toPublicState(initialState),
      fallbackMode: !geminiApiKey,
    };
    return jsonResponse(response, 200);
  }

  if (body.action !== 'submit' && body.action !== 'show_solution') {
    return jsonResponse({ error: 'Unsupported action.' }, 400);
  }

  if (!body.stateToken || typeof body.stateToken !== 'string') {
    return jsonResponse({ error: 'Missing stateToken.' }, 400);
  }

  let currentState: RunState;
  try {
    currentState = verifyRunState(body.stateToken, stateSecret, now);
  } catch (err) {
    const message =
      err instanceof StateTokenError
        ? err.message
        : 'Invalid or expired state token.';
    return jsonResponse({ error: message }, 400);
  }

  if (currentState.status !== 'active' || currentState.turn >= MAX_TURNS) {
    return jsonResponse(
      { error: 'This run has already completed. Start a new run to continue.' },
      409,
    );
  }

  const rawMessage = typeof body.message === 'string' ? body.message : '';
  const sanitized = sanitizeLearnerInput(rawMessage);
  let fallbackMode = !geminiApiKey;

  let evaluation: EvaluationResult;

  if (body.action === 'show_solution') {
    evaluation = {
      verdict: 'solution_request',
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: '',
    };
  } else if (sanitized.length === 0) {
    evaluation = {
      verdict: 'empty',
      missing_elements: ['any Binary Search trace'],
      misconception: null,
      needs_clarification: false,
      tutor_message: '',
    };
  } else if (detectPromptInjection(sanitized)) {
    evaluation = {
      verdict: 'injection',
      missing_elements: ['Binary Search trace for 31'],
      misconception: null,
      needs_clarification: false,
      tutor_message: '',
    };
  } else if (isLegitimateSolutionRequest(sanitized)) {
    evaluation = {
      verdict: 'solution_request',
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: '',
    };
  } else if (!fallbackMode) {
    try {
      evaluation = await evaluateWithGemini(
        { apiKey: geminiApiKey, modelName, fetchFn: deps.fetchFn },
        sanitized,
        currentState.history,
      );
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        fallbackMode = true;
        evaluation = evaluateWithFallback(sanitized);
      } else {
        throw err;
      }
    }
  } else {
    evaluation = evaluateWithFallback(sanitized);
  }

  const decision = decideNextTransition(currentState, evaluation);

  let tutorMessage: string;
  if (!fallbackMode) {
    try {
      tutorMessage = await generateTutorMessageWithGemini(
        { apiKey: geminiApiKey, modelName, fetchFn: deps.fetchFn },
        decision.action,
        evaluation,
        decision.assessment,
        currentState.history,
      );
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        fallbackMode = true;
        tutorMessage = generateFallbackMessage(decision.action, evaluation);
      } else {
        throw err;
      }
    }
  } else {
    tutorMessage = generateFallbackMessage(decision.action, evaluation);
  }

  // Final defense-in-depth leak guard
  if (containsAnswerLeak(tutorMessage, decision.action)) {
    tutorMessage = getSafeFallbackMessage(
      decision.action,
      evaluation.misconception,
    );
  }

  const recordedInput =
    body.action === 'show_solution'
      ? '[Show Solution requested]'
      : sanitized || '[Empty submission]';

  const nextState = applyTransitionToState(
    currentState,
    recordedInput,
    evaluation,
    decision,
    tutorMessage,
  );
  const nextToken = signRunState(nextState, stateSecret, now);

  const response: TutorApiResponse = {
    stateToken: nextToken,
    state: toPublicState(nextState),
    lastAction: decision.action,
    hintLevel: decision.hintLevel,
    tutorMessage,
    verdict: evaluation.verdict,
    misconception: evaluation.misconception,
    assessment: decision.assessment,
    showReferenceSolution: decision.showReferenceSolution,
    referenceSteps: decision.showReferenceSolution ? REFERENCE_STEPS : undefined,
    fallbackMode,
  };

  return jsonResponse(response, 200);
}

export default async function handler(req: Request): Promise<Response> {
  return handleTutorRequest(req, process.env);
}
