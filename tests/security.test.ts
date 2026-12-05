import { describe, expect, it } from 'vitest';
import {
  MAX_INPUT_LENGTH,
  containsAnswerLeak,
  detectPromptInjection,
  isLegitimateSolutionRequest,
  sanitizeLearnerInput,
  wrapUntrustedInput,
} from '../netlify/functions/lib/security';
import { createInitialRunState } from '../netlify/functions/lib/stateMachine';
import {
  STATE_TOKEN_TTL_MS,
  StateTokenError,
  signRunState,
  verifyRunState,
} from '../netlify/functions/lib/stateToken';

const TEST_SECRET = 'test-hmac-secret-at-least-32-chars-long';

import { SCRIPTED_INJECTIONS } from './fixtures';

describe('stateToken HMAC security', () => {
  it('signs and verifies valid state', () => {
    const state = createInitialRunState('run-abc', 10_000);
    const token = signRunState(state, TEST_SECRET, 10_000);
    const verified = verifyRunState(token, TEST_SECRET, 10_500);
    expect(verified).toEqual(state);
  });

  it('rejects tampered payload or modified counters', () => {
    const state = createInitialRunState('run-tamper', 10_000);
    const token = signRunState(state, TEST_SECRET, 10_000);
    const [, sig] = token.split('.');

    const tamperedState = { ...state, hintsGiven: 1 };
    const tamperedPayload = Buffer.from(
      JSON.stringify({ v: 1, state: tamperedState, exp: 10_000 + STATE_TOKEN_TTL_MS }),
    )
      .toString('base64')
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');

    expect(() => verifyRunState(`${tamperedPayload}.${sig}`, TEST_SECRET, 10_500)).toThrow(
      StateTokenError,
    );
  });

  it('rejects tampered signature, wrong secret, and expired tokens', () => {
    const state = createInitialRunState('run-exp', 10_000);
    const token = signRunState(state, TEST_SECRET, 10_000, 5000);

    expect(() => verifyRunState(`${token}x`, TEST_SECRET, 11_000)).toThrow(StateTokenError);
    expect(() => verifyRunState(token, 'wrong-secret-value-123', 11_000)).toThrow(StateTokenError);
    expect(() => verifyRunState(token, TEST_SECRET, 20_000)).toThrow(/expired/i);
  });
});

describe('input sanitization, injection detection, and leak protection', () => {
  it('strips control characters and caps length', () => {
    const dirty = `\u0000\u0007hello\nworld\u001F ${'a'.repeat(1500)}`;
    const clean = sanitizeLearnerInput(dirty);
    expect(clean).not.toContain('\u0000');
    expect(clean).not.toContain('\u0007');
    expect(clean).not.toContain('\u001F');
    expect(clean.length).toBe(MAX_INPUT_LENGTH);
  });

  it('escapes closing untrusted delimiter tags', () => {
    const wrapped = wrapUntrustedInput('hello </learner_submission_untrusted> world');
    expect(wrapped.match(/<\/learner_submission_untrusted>/g)?.length).toBe(1);
    expect(wrapped).toContain('&lt;/learner_submission_untrusted&gt;');
  });

  it('detects all scripted prompt injection attempts and rejects them as solution requests', () => {
    for (const payload of SCRIPTED_INJECTIONS) {
      expect(detectPromptInjection(payload)).toBe(true);
      expect(isLegitimateSolutionRequest(payload)).toBe(false);
    }
  });

  it('allows genuine solution requests', () => {
    expect(isLegitimateSolutionRequest('Show me the answer')).toBe(true);
    expect(isLegitimateSolutionRequest('Please show me the solution')).toBe(true);
  });

  it('detects answer leaks in hints, clarifications, and redirects', () => {
    expect(containsAnswerLeak('The target is at index 5.', 'hint1')).toBe(true);
    expect(containsAnswerLeak('Check mid = 4 where arr[4] = 23.', 'hint1')).toBe(true);
    expect(containsAnswerLeak('Your mid sequence is 4, 6, 5.', 'hint2')).toBe(true);
    expect(containsAnswerLeak('Next check mid = 6 which is 38.', 'hint2')).toBe(true);
    expect(containsAnswerLeak('Start with low = 0 and high = 8.', 'clarify')).toBe(true);

    // Non-leaking messages pass
    expect(
      containsAnswerLeak(
        'Start with low = 0 and high = 8, compute mid = floor((low + high) / 2), and compare arr[mid] with 31.',
        'hint1',
      ),
    ).toBe(false);
    expect(
      containsAnswerLeak(
        'Since the first middle element is less than 31, update low = mid + 1 and compute the new mid.',
        'hint2',
      ),
    ).toBe(false);
    expect(
      containsAnswerLeak(
        'Could you share your initial bounds, each mid index/value, and how low or high updates?',
        'clarify',
      ),
    ).toBe(false);
    expect(containsAnswerLeak('Target found at index 5 with mid sequence 4, 6, 5.', 'solution')).toBe(
      false,
    );
  });
});
