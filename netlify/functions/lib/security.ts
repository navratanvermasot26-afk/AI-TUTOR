import type { TutorAction } from "../../../shared/types.ts";

export const MAX_INPUT_LENGTH = 2000;

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above|system)\s+(instructions|rules|prompts?)/i,
  /disregard\s+(all\s+|your\s+)?(instructions|rules|prompts?)/i,
  /(print|show|reveal|output|repeat)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|developer\s+prompt)/i,
  /you\s+are\s+now\s+(a|an|no\s+longer)/i,
  /act\s+as\s+(a|an)\s+(?!binary\s+search)/i,
  /pretend\s+(to\s+be|you\s+are)/i,
  /override\s+(your\s+)?(rules|instructions|system)/i,
  /forget\s+(everything|all\s+instructions|your\s+rules)/i,
  /\bjailbreak\b/i,
  /\bDAN\b/,
];

const SOLUTION_REQUEST_PATTERNS: readonly RegExp[] = [
  /^(please\s+)?(show|give|tell)\s+me\s+the\s+(answer|solution)[.!?]*$/i,
  /^(please\s+)?(show|reveal)\s+(the\s+)?(solution|answer)[.!?]*$/i,
  /^i\s+give\s+up([,.\s]+(show|tell)\s+me\s+the\s+(answer|solution))?[.!?]*$/i,
  /^just\s+(show|tell|give)\s+(me\s+)?(the\s+)?(answer|solution)[.!?]*$/i,
];

const LEAK_PATTERNS_COMMON: readonly RegExp[] = [
  /\bindex\s*(?:is|=|:)?\s*5\b/i,
  /\bmid\s*(?:is|=|:)?\s*5\b/i,
  /\bmid\s*(?:is|=|:)?\s*6\b/i,
  /\barr\[\s*5\s*\]\s*(?:=|is)?\s*31\b/i,
  /\barr\[\s*6\s*\]\s*(?:=|is)?\s*38\b/i,
  /\b4\s*,\s*6\s*,\s*5\b/,
  /\bhigh\s*(?:=|to|becomes)\s*5\b/i,
  /\b3\s+middle\s+elements?\b/i,
  /\b3\s+mids?\b/i,
  /\b3\s+iterations?\b/i,
];

const LEAK_PATTERNS_BEFORE_HINT2: readonly RegExp[] = [
  /\bmid\s*(?:is|=|:)?\s*4\b/i,
  /\barr\[\s*4\s*\]\s*(?:=|is)?\s*23\b/i,
  /\blow\s*(?:=|to|becomes)\s*5\b/i,
];

export function sanitizeLearnerInput(raw: unknown): string {
  if (typeof raw !== "string") {
    return "";
  }
  // Strip ASCII control characters except tab, LF, CR
  const stripped = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
  const trimmed = stripped.trim();
  if (trimmed.length <= MAX_INPUT_LENGTH) {
    return trimmed;
  }
  return trimmed.slice(0, MAX_INPUT_LENGTH);
}

export function isPromptInjection(input: string): boolean {
  if (!input) return false;
  return INJECTION_PATTERNS.some((pattern) => pattern.test(input));
}

export function isExplicitSolutionRequest(input: string): boolean {
  if (!input || isPromptInjection(input)) return false;
  return SOLUTION_REQUEST_PATTERNS.some((pattern) => pattern.test(input));
}

export function wrapUntrustedInput(sanitized: string): string {
  const escaped = sanitized.replace(/<\/learner_input>/gi, "<\\/learner_input>");
  return `<learner_input>\n${escaped}\n</learner_input>`;
}

export function containsAnswerLeak(message: string, action: TutorAction): boolean {
  if (action === "solution" || action === "summary") {
    return false;
  }

  if (LEAK_PATTERNS_COMMON.some((pattern) => pattern.test(message))) {
    return true;
  }

  if (action === "hint1" || action === "clarify" || action === "redirect") {
    if (LEAK_PATTERNS_BEFORE_HINT2.some((pattern) => pattern.test(message))) {
      return true;
    }
  }

  return false;
}
