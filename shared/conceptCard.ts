import type { ReferenceStep } from './types';

export const PRACTICE_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;
export const PRACTICE_TARGET = 31 as const;
export const MAX_TURNS = 3 as const;
export const MAX_HINTS = 2 as const;
export const MAX_CLARIFICATIONS = 1 as const;

export const REFERENCE_STEPS: readonly ReferenceStep[] = [
  {
    iter: 1,
    low: 0,
    high: 8,
    mid: 4,
    arrMid: 23,
    decision: '31 is greater, low = 5',
  },
  {
    iter: 2,
    low: 5,
    high: 8,
    mid: 6,
    arrMid: 38,
    decision: '31 is smaller, high = 5',
  },
  {
    iter: 3,
    low: 5,
    high: 5,
    mid: 5,
    arrMid: 31,
    decision: 'Target found',
  },
];

export const REFERENCE_SUMMARY_TEXT =
  'Result: index 5, 3 middle elements inspected, success.';

export const CONCEPT_CARD_TEXT = `BINARY SEARCH CONCEPT CARD (SOURCE OF TRUTH — USE ONLY THIS CONTENT):
- Binary Search works on a sorted (ascending), distinct-element array, zero-indexed.
- low = 0, high = n - 1; mid = floor((low + high) / 2).
- If arr[mid] == target: found. If arr[mid] < target: low = mid + 1. If arr[mid] > target: high = mid - 1.
- Repeat while low <= high; if low > high the target is absent.
- Each iteration discards about half the range. Time O(log n); iterative auxiliary space O(1).
- Practice problem: array [3, 8, 12, 17, 23, 31, 38, 42, 56] (n = 9, indices 0..8), target = 31.
- Task: explain how Binary Search finds 31. The answer must include: initial low/high, mid index and value in every iteration, how low/high change, final index, number of mids inspected.
- Reference answer:
  Iter 1: low=0, high=8, mid=4, arr[4]=23 -> 31 is greater, low = 5
  Iter 2: low=5, high=8, mid=6, arr[6]=38 -> 31 is smaller, high = 5
  Iter 3: low=5, high=5, mid=5, arr[5]=31 -> Target found
  Result: index 5, 3 middle elements inspected, success.
- Correct = mid sequence 4, 6, 5, correct low/high updates, final index 5, 3 mids inspected. Equivalent explanations or tables are accepted.
- Evaluation checkpoints: why sorted input is needed; how mid is calculated; why half can be discarded; how low/high update; why it terminates (found or low > high).
- Hint 1 goal: guide the learner to compute the first mid and compare its value with the target.
- Hint 2 goal: help narrow the range after the first comparison WITHOUT revealing the final answer.`;
