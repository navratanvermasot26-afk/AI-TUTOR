export const PRACTICE_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;
export const PRACTICE_TARGET = 31 as const;

export const MAX_TURNS = 3 as const;
export const MAX_HINTS = 2 as const;

export interface ReferenceStep {
  iter: number;
  low: number;
  high: number;
  mid: number;
  arrMid: number;
  decision: string;
}

export const REFERENCE_STEPS: readonly ReferenceStep[] = [
  { iter: 1, low: 0, high: 8, mid: 4, arrMid: 23, decision: "31 is greater, low = 5" },
  { iter: 2, low: 5, high: 8, mid: 6, arrMid: 38, decision: "31 is smaller, high = 5" },
  { iter: 3, low: 5, high: 5, mid: 5, arrMid: 31, decision: "Target found" },
] as const;

export const REFERENCE_SUMMARY_TEXT =
  "Result: index 5, 3 middle elements inspected, success.";

export const CONCEPT_CARD_TEXT = `CONCEPT CARD: Binary Search
- Binary Search works on a sorted (ascending), distinct-element array, zero-indexed.
- low = 0, high = n-1; mid = floor((low+high)/2).
- If arr[mid] == target: found. If arr[mid] < target: low = mid+1. If arr[mid] > target: high = mid-1.
- Repeat while low <= high; if low > high the target is absent.
- Each iteration discards about half the range. Time O(log n); iterative auxiliary space O(1).
- Practice Problem: array = [3, 8, 12, 17, 23, 31, 38, 42, 56] (indices 0..8), target = 31.
- Task: explain how Binary Search finds 31. The answer must include: initial low/high, mid index and value in every iteration, how low/high change, final index, number of mids inspected.
- Reference answer:
  Iter 1: low=0, high=8, mid=4, arr[4]=23 -> 31 is greater, low = 5
  Iter 2: low=5, high=8, mid=6, arr[6]=38 -> 31 is smaller, high = 5
  Iter 3: low=5, high=5, mid=5, arr[5]=31 -> Target found
  Result: index 5, 3 middle elements inspected, success.
- Evaluation checkpoints: why sorted input is needed; how mid is calculated; why half can be discarded; how low/high update; why it terminates (found or low > high).
- Hint 1: guide the learner to compute the first mid and compare its value with the target.
- Hint 2: help narrow the range after the first comparison WITHOUT revealing the final answer.`;
