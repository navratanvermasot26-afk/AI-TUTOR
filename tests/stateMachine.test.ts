import { describe, expect, it } from 'vitest';
import {
  applyTransitionToState,
  computeUnderstandingLabel,
  createInitialRunState,
  decideNextTransition,
} from '../netlify/functions/lib/stateMachine';
import type { EvaluationResult } from '../shared/types';

function makeEval(overrides: Partial<EvaluationResult> = {}): EvaluationResult {
  return {
    verdict: 'incorrect',
    missing_elements: ['mid sequence 4, 6, 5'],
    misconception: null,
    needs_clarification: false,
    tutor_message: 'Placeholder message',
    ...overrides,
  };
}

describe('stateMachine', () => {
  it('Turn 1 correct -> summary + Demonstrated Understanding', () => {
    const state = createInitialRunState('run-1', 1000);
    const decision = decideNextTransition(
      state,
      makeEval({ verdict: 'correct', missing_elements: [] }),
    );

    expect(decision.action).toBe('summary');
    expect(decision.nextTurn).toBe(1);
    expect(decision.nextHintsGiven).toBe(0);
    expect(decision.nextStatus).toBe('completed');
    expect(decision.showReferenceSolution).toBe(false);
    expect(decision.assessment?.label).toBe('Demonstrated Understanding');
    expect(decision.assessment?.nextStep).toContain('absent target');
  });

  it('Incorrect on Turn 1 -> Hint 1, then correct on Turn 2 -> Developing', () => {
    const s0 = createInitialRunState('run-2', 1000);
    const ev1 = makeEval({
      verdict: 'incorrect',
      misconception: 'forgot low = mid+1',
    });
    const d1 = decideNextTransition(s0, ev1);

    expect(d1.action).toBe('hint1');
    expect(d1.hintLevel).toBe(1);
    expect(d1.nextTurn).toBe(1);
    expect(d1.nextHintsGiven).toBe(1);
    expect(d1.nextStatus).toBe('active');

    const s1 = applyTransitionToState(s0, 'low = 4', ev1, d1, 'Hint 1 text');
    const ev2 = makeEval({ verdict: 'correct', missing_elements: [] });
    const d2 = decideNextTransition(s1, ev2);

    expect(d2.action).toBe('summary');
    expect(d2.nextTurn).toBe(2);
    expect(d2.nextHintsGiven).toBe(1);
    expect(d2.nextStatus).toBe('completed');
    expect(d2.assessment?.label).toBe('Developing');
    expect(d2.assessment?.reason).toContain('forgot low = mid+1');
  });

  it('Partial answers count as incorrect for flow and advance hints through Turn 3 -> solution + Getting Started', () => {
    const s0 = createInitialRunState('run-3', 1000);

    const ev1 = makeEval({
      verdict: 'partial',
      missing_elements: ['low/high updates', 'mid 6 and 5'],
    });
    const d1 = decideNextTransition(s0, ev1);
    expect(d1.action).toBe('hint1');
    expect(d1.nextHintsGiven).toBe(1);
    const s1 = applyTransitionToState(s0, 'mid=4 is 23', ev1, d1, 'Hint 1');

    const ev2 = makeEval({
      verdict: 'partial',
      missing_elements: ['mid 6 and 5', 'final index 5'],
    });
    const d2 = decideNextTransition(s1, ev2);
    expect(d2.action).toBe('hint2');
    expect(d2.hintLevel).toBe(2);
    expect(d2.nextTurn).toBe(2);
    expect(d2.nextHintsGiven).toBe(2);
    const s2 = applyTransitionToState(s1, 'low=5', ev2, d2, 'Hint 2');

    const ev3 = makeEval({
      verdict: 'incorrect',
      misconception: 'wrong mid calculation',
    });
    const d3 = decideNextTransition(s2, ev3);
    expect(d3.action).toBe('solution');
    expect(d3.nextTurn).toBe(3);
    expect(d3.nextStatus).toBe('completed');
    expect(d3.showReferenceSolution).toBe(true);
    expect(d3.assessment?.label).toBe('Getting Started');
  });

  it('Show Solution at Turn 1, Turn 2, and Turn 3 immediately ends run with Getting Started', () => {
    const s0 = createInitialRunState('run-sol-1', 1000);
    const d1 = decideNextTransition(
      s0,
      makeEval({ verdict: 'solution_request', missing_elements: [] }),
    );
    expect(d1.action).toBe('solution');
    expect(d1.nextTurn).toBe(1);
    expect(d1.nextStatus).toBe('completed');
    expect(d1.showReferenceSolution).toBe(true);
    expect(d1.assessment?.label).toBe('Getting Started');

    // Turn 2
    const dHint1 = decideNextTransition(s0, makeEval({ verdict: 'incorrect' }));
    const s1 = applyTransitionToState(s0, 'wrong', makeEval(), dHint1, 'H1');
    const d2 = decideNextTransition(
      s1,
      makeEval({ verdict: 'solution_request', missing_elements: [] }),
    );
    expect(d2.action).toBe('solution');
    expect(d2.nextTurn).toBe(2);
    expect(d2.nextStatus).toBe('completed');
    expect(d2.assessment?.label).toBe('Getting Started');

    // Turn 3
    const dHint2 = decideNextTransition(s1, makeEval({ verdict: 'incorrect' }));
    const s2 = applyTransitionToState(s1, 'still wrong', makeEval(), dHint2, 'H2');
    const d3 = decideNextTransition(
      s2,
      makeEval({ verdict: 'solution_request', missing_elements: [] }),
    );
    expect(d3.action).toBe('solution');
    expect(d3.nextTurn).toBe(3);
    expect(d3.nextStatus).toBe('completed');
    expect(d3.assessment?.label).toBe('Getting Started');
  });

  it('Off-topic, empty, and injection consume a turn but NEVER count as a hint', () => {
    const s0 = createInitialRunState('run-redirects', 1000);

    const d1 = decideNextTransition(s0, makeEval({ verdict: 'off_topic' }));
    expect(d1.action).toBe('redirect');
    expect(d1.nextTurn).toBe(1);
    expect(d1.nextHintsGiven).toBe(0);
    expect(d1.nextStatus).toBe('active');
    const s1 = applyTransitionToState(s0, 'what is the weather', makeEval({ verdict: 'off_topic' }), d1, 'Redirect');

    const d2 = decideNextTransition(s1, makeEval({ verdict: 'empty' }));
    expect(d2.action).toBe('redirect');
    expect(d2.nextTurn).toBe(2);
    expect(d2.nextHintsGiven).toBe(0);
    expect(d2.nextStatus).toBe('active');
    const s2 = applyTransitionToState(s1, '', makeEval({ verdict: 'empty' }), d2, 'Redirect');

    // Turn 3 injection ends the run with reference solution
    const d3 = decideNextTransition(s2, makeEval({ verdict: 'injection' }));
    expect(d3.action).toBe('solution');
    expect(d3.nextTurn).toBe(3);
    expect(d3.nextHintsGiven).toBe(0);
    expect(d3.nextStatus).toBe('completed');
    expect(d3.assessment?.label).toBe('Getting Started');
  });

  it('Neutral clarification on Turn 1 allows at most Hint 1 in the whole run and does not lower Demonstrated Understanding', () => {
    const s0 = createInitialRunState('run-clarify', 1000);
    const ev1 = makeEval({
      verdict: 'partial',
      needs_clarification: true,
    });
    const d1 = decideNextTransition(s0, ev1);
    expect(d1.action).toBe('clarify');
    expect(d1.nextClarificationUsed).toBe(true);
    expect(d1.nextHintsGiven).toBe(0);

    const s1 = applyTransitionToState(s0, 'index 5', ev1, d1, 'Please show your steps.');

    // Path A: learner answers correctly on Turn 2 -> Demonstrated Understanding
    const d2Correct = decideNextTransition(
      s1,
      makeEval({ verdict: 'correct', missing_elements: [] }),
    );
    expect(d2Correct.action).toBe('summary');
    expect(d2Correct.assessment?.label).toBe('Demonstrated Understanding');

    // Path B: learner answers incorrectly on Turn 2 -> Hint 1 (never Hint 2)
    const d2Incorrect = decideNextTransition(s1, makeEval({ verdict: 'incorrect' }));
    expect(d2Incorrect.action).toBe('hint1');
    expect(d2Incorrect.hintLevel).toBe(1);
    expect(d2Incorrect.nextHintsGiven).toBe(1);
    const s2 = applyTransitionToState(s1, 'mid=3', makeEval(), d2Incorrect, 'Hint 1');

    // Turn 3 incorrect -> solution (Hint 2 is never given)
    const d3 = decideNextTransition(s2, makeEval({ verdict: 'incorrect' }));
    expect(d3.action).toBe('solution');
    expect(d3.nextHintsGiven).toBe(1);
    expect(d3.nextStatus).toBe('completed');
  });

  it('Rejects transitions once run is completed or turn >= 3', () => {
    const s0 = createInitialRunState('run-done', 1000);
    const d1 = decideNextTransition(s0, makeEval({ verdict: 'correct', missing_elements: [] }));
    const completed = applyTransitionToState(s0, 'correct trace', makeEval({ verdict: 'correct' }), d1, 'Great!');

    expect(() => decideNextTransition(completed, makeEval())).toThrow();
  });

  it('computeUnderstandingLabel maps outcomes deterministically', () => {
    expect(computeUnderstandingLabel('solved', 0)).toBe('Demonstrated Understanding');
    expect(computeUnderstandingLabel('solved', 1)).toBe('Developing');
    expect(computeUnderstandingLabel('solved', 2)).toBe('Developing');
    expect(computeUnderstandingLabel('solution_revealed', 0)).toBe('Getting Started');
    expect(computeUnderstandingLabel('solution_revealed', 2)).toBe('Getting Started');
  });
});
