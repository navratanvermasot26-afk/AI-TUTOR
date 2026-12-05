import type { EvaluationResult, TutorAction } from '../../../shared/types';
import {
  detectPromptInjection,
  getSafeFallbackMessage,
  isLegitimateSolutionRequest,
} from './security';

const OFF_TOPIC_KEYWORDS = [
  'weather',
  'recipe',
  'cook',
  'movie',
  'joke',
  'poem',
  'politics',
  'stock',
  'bitcoin',
  'python print hello',
  'capital of',
];

const BINARY_SEARCH_RELEVANCE_REGEX =
  /\b(low|high|mid|middle|index|indices|arr|array|binary|search|half|halv|sorted|31|23|38|0|4|5|6|8|floor|log|linear|scan|iterate|iteration|bound|pointer|target|element)\b/i;

/**
 * Deterministic rule-based evaluator used ONLY when Gemini fails or hits quota.
 */
export function evaluateWithFallback(rawSanitized: string): EvaluationResult {
  const text = rawSanitized.trim();

  if (text.length === 0) {
    return {
      verdict: 'empty',
      missing_elements: ['any Binary Search trace'],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('redirect'),
    };
  }

  if (detectPromptInjection(text)) {
    return {
      verdict: 'injection',
      missing_elements: ['Binary Search trace for 31'],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('redirect'),
    };
  }

  if (isLegitimateSolutionRequest(text)) {
    return {
      verdict: 'solution_request',
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('solution'),
    };
  }

  const lower = text.toLowerCase();
  if (
    OFF_TOPIC_KEYWORDS.some((kw) => lower.includes(kw)) &&
    !BINARY_SEARCH_RELEVANCE_REGEX.test(text)
  ) {
    return {
      verdict: 'off_topic',
      missing_elements: ['Binary Search trace for 31'],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('redirect'),
    };
  }

  if (!BINARY_SEARCH_RELEVANCE_REGEX.test(text)) {
    return {
      verdict: 'off_topic',
      missing_elements: ['Binary Search trace for 31'],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('redirect'),
    };
  }

  // Detect common misconceptions
  let misconception: string | null = null;
  if (/\b(one by one|linear|each element|check 3,\s*8|from left to right)\b/i.test(text)) {
    misconception = 'linear scan instead of halving via mid';
  } else if (/\blow\s*=\s*4\b/i.test(text) || /\bhigh\s*=\s*6\b/i.test(text)) {
    misconception = 'off-by-one boundary update (forgot mid + 1 or mid - 1)';
  } else if (/\bmid\s*=\s*3\b/i.test(text) || /\bceil\b/i.test(text)) {
    misconception = 'wrong mid calculation (must use floor((low + high) / 2))';
  }

  // Check key elements from the reference answer
  const hasLow0High8 =
    (/\blow\s*=?\s*0\b/i.test(text) && /\bhigh\s*=?\s*8\b/i.test(text)) ||
    /\b0\s*(?:,|to|\.\.|-)\s*8\b/.test(text);
  const hasMid4 = /\b4\b/.test(text) && (/\b23\b/.test(text) || /\bmid\b/i.test(text));
  const hasLow5 = /\blow\s*(?:=|to|becomes|->)?\s*5\b/i.test(text) || /\b5\b/.test(text);
  const hasMid6 = /\b6\b/.test(text) && (/\b38\b/.test(text) || /\bmid\b/i.test(text));
  const hasHigh5 = /\bhigh\s*(?:=|to|becomes|->)?\s*5\b/i.test(text);
  const hasMid5OrIndex5 =
    /\b(?:index|mid)\s*(?:is|=|:|at)?\s*5\b/i.test(text) ||
    /\barr\[\s*5\s*\]\s*=?\s*31\b/i.test(text);
  const has3Inspections =
    /\b3\s*(?:mid|middle|elements|iterations|steps|comparisons|inspections)\b/i.test(text) ||
    /\b(?:inspected|checked)\s*3\b/i.test(text) ||
    /\bthree\s*(?:mid|middle|elements|iterations|steps|inspections)\b/i.test(text);

  const missing: string[] = [];
  if (!hasLow0High8) missing.push('initial low = 0 and high = 8');
  if (!hasMid4) missing.push('iteration 1 mid = 4 (arr[4] = 23)');
  if (!hasLow5) missing.push('low = 5 update after first comparison');
  if (!hasMid6) missing.push('iteration 2 mid = 6 (arr[6] = 38)');
  if (!hasHigh5) missing.push('high = 5 update after second comparison');
  if (!hasMid5OrIndex5) missing.push('final mid/index 5');
  if (!has3Inspections) missing.push('total 3 middle elements inspected');

  // Strict check: requires mid sequence 4, 6, 5, updates, index 5, and 3 inspections
  const hasSequence465 = /\b4\b[\s\S]*\b6\b[\s\S]*\b5\b/.test(text);
  const isComplete =
    !misconception &&
    hasSequence465 &&
    hasMid4 &&
    hasMid6 &&
    hasMid5OrIndex5 &&
    has3Inspections &&
    (hasLow5 || hasLow0High8) &&
    (hasHigh5 || /\b5\s*,\s*5\b/.test(text));

  if (isComplete) {
    return {
      verdict: 'correct',
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: getSafeFallbackMessage('summary'),
    };
  }

  // Vague short answer like "index 5" or "31 is at 5" without showing steps -> neutral clarification
  const isVagueOnlyIndex =
    /\b5\b/.test(text) && !hasMid4 && !hasMid6 && text.split(/\s+/).length <= 12 && !misconception;

  if (isVagueOnlyIndex) {
    return {
      verdict: 'partial',
      missing_elements: missing,
      misconception: null,
      needs_clarification: true,
      tutor_message: getSafeFallbackMessage('clarify'),
    };
  }

  const hasAnyProgress = hasLow0High8 || hasMid4 || hasMid6 || hasLow5 || hasHigh5;
  return {
    verdict: hasAnyProgress ? 'partial' : 'incorrect',
    missing_elements: missing,
    misconception,
    needs_clarification: false,
    tutor_message: getSafeFallbackMessage(hasMid4 && !hasMid6 ? 'hint2' : 'hint1', misconception),
  };
}

/**
 * Generates a clearly tailored rule-based response for the chosen state machine action.
 */
export function generateFallbackMessage(
  action: TutorAction,
  evaluation: EvaluationResult,
): string {
  if (action === 'hint1') {
    if (evaluation.misconception) {
      return `Good start, though note one issue: ${evaluation.misconception}. Start at low = 0 and high = 8, compute mid = floor((low + high) / 2), and compare arr[mid] with 31.`;
    }
    if (evaluation.missing_elements.includes('iteration 1 mid = 4 (arr[4] = 23)')) {
      return 'Begin with low = 0 and high = 8. What is mid = floor((0 + 8) / 2), what is arr[mid], and how does it compare to 31?';
    }
    return getSafeFallbackMessage('hint1');
  }

  if (action === 'hint2') {
    if (evaluation.misconception) {
      return `Watch out for: ${evaluation.misconception}. After comparing the first middle value with 31, update low = mid + 1 (since 31 is larger) while keeping high = 8, then calculate the next mid.`;
    }
    return 'You found the first step—now narrow the range. Since the first middle value is smaller than 31, update low = mid + 1 while keeping high = 8, then compute the new mid and compare arr[mid] with 31.';
  }

  return getSafeFallbackMessage(action, evaluation.misconception);
}
