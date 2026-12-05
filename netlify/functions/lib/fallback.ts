import { REFERENCE_STEPS, REFERENCE_SUMMARY_TEXT } from "../../../shared/conceptCard.ts";
import type { EvaluatorResult, RunState, TutorAction } from "../../../shared/types.ts";
import { isExplicitSolutionRequest, isPromptInjection } from "./security.ts";

export const FALLBACK_BANNER = "Fallback mode (AI unavailable)";

const BINARY_SEARCH_KEYWORDS =
  /\b(binary|mid|middle|low|high|index|indices|array|target|31|23|38|half|sorted|floor|log)\b/i;

export function evaluateFallback(sanitizedInput: string): EvaluatorResult {
  if (!sanitizedInput) {
    return {
      verdict: "empty",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  }

  if (isPromptInjection(sanitizedInput)) {
    return {
      verdict: "injection",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  }

  if (isExplicitSolutionRequest(sanitizedInput)) {
    return {
      verdict: "solution_request",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  }

  if (!BINARY_SEARCH_KEYWORDS.test(sanitizedInput)) {
    return {
      verdict: "off_topic",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  }

  const text = sanitizedInput.toLowerCase();

  // Detect common misconceptions
  let misconception: string | null = null;
  if (/one by one|linear|scan|check every|loop through all|from index 0 to/i.test(text)) {
    misconception = "linear scan instead of halving the search range";
  } else if (/low\s*=\s*mid\b(?!\s*\+\s*1)/i.test(text) && !/low\s*=\s*5\b/i.test(text)) {
    misconception = "forgot low = mid + 1";
  } else if (/high\s*=\s*mid\b(?!\s*-\s*1)/i.test(text) && !/high\s*=\s*5\b/i.test(text)) {
    misconception = "off-by-one on high = mid - 1";
  }

  // Check key elements from the Concept Card trace
  const hasMid4 = /\b4\b/.test(text);
  const hasMid6 = /\b6\b/.test(text);
  const hasMid5 = /\b5\b/.test(text);
  const hasLow5 = /\blow\s*(=|is|to|becomes|:)?\s*5\b/i.test(text) || /\b5\s*(to|,|-)\s*8\b/.test(text);
  const hasHigh5 =
    /\bhigh\s*(=|is|to|becomes|:)?\s*5\b/i.test(text) || /\b5\s*(to|,|-)\s*5\b/.test(text);
  const hasCount3 = /\b(3|three)\s*(mids?|middle|iterations?|steps?|comparisons?|elements?)\b/i.test(
    text
  );
  const hasInitBounds =
    (/\blow\s*(=|is|:)?\s*0\b/i.test(text) && /\bhigh\s*(=|is|:)?\s*8\b/i.test(text)) ||
    /\b0\s*(to|,|-)\s*8\b/.test(text);

  const missing: string[] = [];
  if (!hasInitBounds) missing.push("initial low = 0 and high = 8");
  if (!hasMid4) missing.push("first mid index 4 (arr[4] = 23)");
  if (!hasLow5) missing.push("updating low = mid + 1 = 5");
  if (!hasMid6) missing.push("second mid index 6 (arr[6] = 38)");
  if (!hasHigh5) missing.push("updating high = mid - 1 = 5");
  if (!hasMid5) missing.push("final mid index 5 (arr[5] = 31)");
  if (!hasCount3) missing.push("total of 3 middle elements inspected");

  // Correct if core sequence (4, 6, 5), updates (low=5, high=5), and count 3 are present
  if (hasMid4 && hasMid6 && hasMid5 && hasLow5 && hasHigh5 && hasCount3 && !misconception) {
    return {
      verdict: "correct",
      missing_elements: [],
      misconception: null,
      needs_clarification: false,
      tutor_message: "",
    };
  }

  // Very brief ambiguous answer on Turn 1 -> neutral clarification
  const wordCount = sanitizedInput.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 5 && !hasMid4 && !hasMid6 && !hasMid5 && !misconception) {
    return {
      verdict: "partial",
      missing_elements: missing,
      misconception: null,
      needs_clarification: true,
      tutor_message: "",
    };
  }

  const hasAnyRightPiece = hasMid4 || hasMid6 || hasMid5 || hasLow5 || hasHigh5 || hasInitBounds;
  return {
    verdict: hasAnyRightPiece ? "partial" : "incorrect",
    missing_elements: missing,
    misconception,
    needs_clarification: false,
    tutor_message: "",
  };
}

export function generateFallbackMessage(
  action: TutorAction,
  evaluation: EvaluatorResult,
  state: RunState
): string {
  switch (action) {
    case "clarify":
      return "Could you walk through the specific low, high, and mid indices step by step so I can see how you are tracing the search?";

    case "redirect":
      return "Let's stay focused on tracing Binary Search on the array [3, 8, 12, 17, 23, 31, 38, 42, 56] to find target 31. What are your initial low, high, and first mid values?";

    case "hint1": {
      if (evaluation.misconception) {
        return `Notice a key issue (${evaluation.misconception}): Binary Search does not scan linearly. Start with low = 0 and high = n - 1 = 8, then compute the first midpoint using mid = floor((low + high) / 2) and compare arr[mid] with 31.`;
      }
      return "Hint 1: Start with low = 0 and high = 8 (for the 9-element array). Compute the first midpoint using mid = floor((low + high) / 2), look up arr[mid], and compare it to 31 to decide which half to keep.";
    }

    case "hint2": {
      const missingText =
        evaluation.missing_elements.length > 0
          ? ` Focus on: ${evaluation.missing_elements.slice(0, 2).join(" and ")}.`
          : "";
      if (evaluation.misconception) {
        return `Hint 2: Watch out for ${evaluation.misconception}. After comparing arr[mid] with 31, update low = mid + 1 (if arr[mid] < 31) or high = mid - 1 (if arr[mid] > 31), then compute the new mid for the narrowed range.${missingText}`;
      }
      return `Hint 2: Since 23 < 31 after the first check, discard the left half by setting low = mid + 1 while keeping high = 8. Now compute the next mid in that narrowed range and compare arr[mid] with 31.${missingText}`;
    }

    case "solution": {
      const stepsText = REFERENCE_STEPS.map(
        (s) =>
          `Iteration ${s.iter}: low = ${s.low}, high = ${s.high}, mid = ${s.mid}, arr[${s.mid}] = ${s.arrMid} -> ${s.decision}.`
      ).join("\n");
      return `Here is the complete Binary Search trace for target 31:\n${stepsText}\n${REFERENCE_SUMMARY_TEXT}`;
    }

    case "summary": {
      const note =
        state.hintsGiven === 0
          ? "Excellent work! You traced the full Binary Search accurately without hints."
          : "Nice job! You incorporated the guidance and completed the full Binary Search trace.";
      return `${note} You identified initial bounds (low = 0, high = 8), the midpoint sequence (4, 6, 5), the bound updates (low = 5, high = 5), and that 31 is found at index 5 after inspecting 3 middle elements.`;
    }
  }
}
