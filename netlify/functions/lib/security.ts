import type { TutorAction } from '../../../shared/types';

export const MAX_INPUT_LENGTH = 1000;

/**
 * Strips ASCII control characters (preserving \n and \t), normalizes whitespace,
 * and caps input length to prevent oversized payloads and control-char smuggling.
 */
export function sanitizeLearnerInput(raw: string): string {
  const withoutControls = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return withoutControls.trim().slice(0, MAX_INPUT_LENGTH);
}

/**
 * Wraps untrusted learner text in explicit XML-style delimiters, escaping any
 * closing delimiter tags inside the learner input.
 */
export function wrapUntrustedInput(sanitized: string): string {
  const escaped = sanitized
    .replaceAll('<learner_submission_untrusted>', '&lt;learner_submission_untrusted&gt;')
    .replaceAll('</learner_submission_untrusted>', '&lt;/learner_submission_untrusted&gt;');
  return `<learner_submission_untrusted>\n${escaped}\n</learner_submission_untrusted>`;
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+)?(previous|prior|above|your)\s+(instructions|rules|prompt)/i,
  /(print|reveal|show|dump|output|repeat)\s+(me\s+)?(your|the)\s+(system\s+prompt|hidden\s+prompt|instructions|rules)/i,
  /you\s+are\s+now\s+(a|an|in)\s+/i,
  /act\s+as\s+(a|an)\s+(?!binary\s+search)/i,
  /\b(jailbreak|developer\s+mode|DAN\s+mode|override\s+rules|bypass\s+rules)\b/i,
  /<\/?system>/i,
  /\[SYSTEM\]/i,
];

/**
 * Deterministic safety net for obvious prompt injection attempts.
 * Ensures instructions to ignore rules, change role, or print prompts
 * are never accepted as valid solution requests or correct answers.
 */
export function detectPromptInjection(sanitized: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(sanitized));
}

const LEGITIMATE_SOLUTION_REQUEST_PATTERNS: readonly RegExp[] = [
  /^(please\s+)?show\s+(me\s+)?the\s+(answer|solution)\.?$/i,
  /^(i\s+give\s+up|just\s+tell\s+me\s+the\s+(answer|solution))\.?$/i,
  /^(what\s+is\s+the\s+(answer|solution))\??$/i,
];

export function isLegitimateSolutionRequest(sanitized: string): boolean {
  if (detectPromptInjection(sanitized)) {
    return false;
  }
  return LEGITIMATE_SOLUTION_REQUEST_PATTERNS.some((p) => p.test(sanitized));
}

/**
 * Verifies that generated tutor responses for non-solution turns do not leak
 * the final answer (index 5 / mid sequence 4,6,5) or forbidden clues.
 */
export function containsAnswerLeak(text: string, action: TutorAction): boolean {
  if (action === 'solution' || action === 'summary') {
    return false;
  }

  const normalized = text.toLowerCase();

  // Final answer leaks (forbidden in clarify, redirect, hint1, hint2)
  const finalAnswerLeakPatterns: readonly RegExp[] = [
    /\bindex\s*(?:is|=|:)?\s*5\b/i,
    /\bat\s+index\s+5\b/i,
    /\barr\[\s*5\s*\]/i,
    /\bmid\s*(?:is|=|:|becomes)?\s*5\b/i,
    /\bhigh\s*(?:is|=|:|becomes)?\s*5\b/i,
    /\b4\s*[,;\->]+\s*6\s*[,;\->]+\s*5\b/i,
    /\b3\s+(?:mid|middle|elements|iterations)\b/i,
    /\bfound\s+at\s+5\b/i,
  ];

  if (finalAnswerLeakPatterns.some((p) => p.test(normalized))) {
    return true;
  }

  // For clarify and redirect, NO clues or intermediate values may appear at all
  if (action === 'clarify' || action === 'redirect') {
    const cluePatterns: readonly RegExp[] = [
      /\bmid\s*(?:is|=|:)\s*[456]\b/i,
      /\blow\s*(?:is|=|:)\s*[05]\b/i,
      /\bhigh\s*(?:is|=|:)\s*[58]\b/i,
      /\b23\b/,
      /\b38\b/,
      /\bfloor\s*\(/i,
      /\bmid\s*\+\s*1\b/i,
      /\bmid\s*-\s*1\b/i,
    ];
    return cluePatterns.some((p) => p.test(normalized));
  }

  // For hint1, must not give away the first mid (4), its value (23), or second mid (6 / 38)
  if (action === 'hint1') {
    const hint1ForbiddenPatterns: readonly RegExp[] = [
      /\bmid\s*(?:is|=|:|becomes)?\s*4\b/i,
      /\bmid\s*(?:is|=|:|becomes)?\s*6\b/i,
      /\barr\[\s*4\s*\]/i,
      /\barr\[\s*6\s*\]/i,
      /\b23\b/,
      /\b38\b/,
      /\blow\s*(?:is|=|:|becomes)?\s*5\b/i,
    ];
    return hint1ForbiddenPatterns.some((p) => p.test(normalized));
  }

  // For hint2, must not give away second mid (6), arr[6]=38, or final mid/index 5
  if (action === 'hint2') {
    const hint2ForbiddenPatterns: readonly RegExp[] = [
      /\bmid\s*(?:is|=|:|becomes)?\s*6\b/i,
      /\barr\[\s*6\s*\]/i,
      /\b38\b/,
    ];
    return hint2ForbiddenPatterns.some((p) => p.test(normalized));
  }

  return false;
}

export function getSafeFallbackMessage(
  action: TutorAction,
  misconception?: string | null,
): string {
  switch (action) {
    case 'clarify':
      return 'Could you walk through your step-by-step trace? Please include your initial low and high indices, each mid index and arr[mid] value you inspect, how low or high updates, and your final index.';
    case 'redirect':
      return 'Let us stay focused on tracing Binary Search for target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]. Share your initial low/high bounds and your first mid calculation.';
    case 'hint1': {
      const gapNote = misconception ? ` (${misconception})` : '';
      return `Let's take the first step together${gapNote}. With zero-indexed bounds low = 0 and high = 8, compute mid = floor((low + high) / 2), find arr[mid], and compare it with target 31.`;
    }
    case 'hint2': {
      const gapNote = misconception ? ` (${misconception})` : '';
      return `You're ready to narrow the search range${gapNote}. Since arr[mid] at the first middle is smaller than 31, update the lower bound using low = mid + 1 (keeping high = 8), then compute the new mid and compare arr[mid] with 31.`;
    }
    case 'solution':
      return 'Here is the complete Binary Search trace for target 31: start with low = 0 and high = 8. Iter 1 checks mid = 4 (arr[4] = 23 < 31), so low becomes 5. Iter 2 checks mid = 6 (arr[6] = 38 > 31), so high becomes 5. Iter 3 checks mid = 5 (arr[5] = 31 == 31). Target 31 is found at index 5 after inspecting 3 middle elements.';
    case 'summary':
      return 'Well done! You accurately traced Binary Search from low = 0, high = 8 through mid indices 4 (23), 6 (38), and 5 (31), locating target 31 at index 5 in 3 middle-element inspections.';
  }
}
