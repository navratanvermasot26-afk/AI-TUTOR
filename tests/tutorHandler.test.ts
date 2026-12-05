import { describe, expect, it } from 'vitest';
import { handleTutorRequest } from '../netlify/functions/tutor';
import type { TutorApiResponse } from '../shared/types';
import { SCRIPTED_INJECTIONS } from './fixtures';

const ENV = {
  GEMINI_API_KEY: 'fake-gemini-key-should-never-leak',
  STATE_SECRET: 'super-secret-hmac-key-for-unit-tests-12345',
  MODEL_NAME: 'gemini-3.5-flash-lite',
};

function geminiJsonOk(payload: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(payload) }],
          },
        },
      ],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function makeMockFetch(sequence: Array<() => Response | Promise<Response>>): typeof fetch {
  let idx = 0;
  return (async () => {
    const fn = sequence[idx] ?? sequence[sequence.length - 1];
    idx += 1;
    return fn();
  }) as unknown as typeof fetch;
}

async function postTutor(
  body: Record<string, unknown>,
  fetchFn?: typeof fetch,
  env = ENV,
): Promise<{ status: number; data: TutorApiResponse & { error?: string } }> {
  const req = new Request('http://localhost/.netlify/functions/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const res = await handleTutorRequest(req, env, { fetchFn });
  const data = (await res.json()) as TutorApiResponse & { error?: string };
  return { status: res.status, data };
}

describe('tutor Netlify handler integration', () => {
  it('happy path: correct on Turn 1 -> Demonstrated Understanding & secrets never leak', async () => {
    const fetchMock = makeMockFetch([
      () =>
        geminiJsonOk({
          verdict: 'correct',
          missing_elements: [],
          misconception: null,
          needs_clarification: false,
          tutor_message: 'ok',
        }),
      () =>
        geminiJsonOk({
          tutor_message:
            'Great trace! You found 31 at index 5 across 3 inspections (mids 4, 6, 5).',
        }),
    ]);

    const init = await postTutor({ action: 'init' }, fetchMock);
    expect(init.status).toBe(200);
    expect(init.data.state.turn).toBe(0);

    const turn1 = await postTutor(
      {
        action: 'submit',
        stateToken: init.data.stateToken,
        message: 'low=0, high=8, mids 4 (23)->low=5, 6 (38)->high=5, 5 (31) found at index 5, 3 mids',
      },
      fetchMock,
    );

    expect(turn1.status).toBe(200);
    expect(turn1.data.lastAction).toBe('summary');
    expect(turn1.data.state.status).toBe('completed');
    expect(turn1.data.assessment?.label).toBe('Demonstrated Understanding');
    expect(turn1.data.fallbackMode).toBe(false);

    const serialized = JSON.stringify(turn1.data);
    expect(serialized).not.toContain(ENV.GEMINI_API_KEY);
    expect(serialized).not.toContain(ENV.STATE_SECRET);

    // Subsequent input after run ends is rejected
    const afterEnd = await postTutor(
      { action: 'submit', stateToken: turn1.data.stateToken, message: 'another try' },
      fetchMock,
    );
    expect(afterEnd.status).toBe(409);
  });

  it('Start New Run (init) resets turn, hints, clarification, and status completely', async () => {
    const fetchMock = makeMockFetch([
      () =>
        geminiJsonOk({
          verdict: 'incorrect',
          missing_elements: ['first mid'],
          misconception: 'linear scan',
          needs_clarification: false,
          tutor_message: 'ok',
        }),
      () =>
        geminiJsonOk({
          tutor_message:
            'Instead of scanning sequentially, compute mid = floor((0 + 8) / 2) and compare arr[mid] with 31.',
        }),
    ]);

    const init1 = await postTutor({ action: 'init' }, fetchMock);
    const t1 = await postTutor(
      { action: 'submit', stateToken: init1.data.stateToken, message: 'check 3, 8, 12...' },
      fetchMock,
    );
    expect(t1.data.state.turn).toBe(1);
    expect(t1.data.state.hintsGiven).toBe(1);

    const init2 = await postTutor({ action: 'init' }, fetchMock);
    expect(init2.data.state.runId).not.toBe(init1.data.state.runId);
    expect(init2.data.state.turn).toBe(0);
    expect(init2.data.state.hintsGiven).toBe(0);
    expect(init2.data.state.clarificationUsed).toBe(false);
    expect(init2.data.state.status).toBe('active');
  });

  it('retries once on invalid JSON from Gemini, then succeeds if second response is valid', async () => {
    const fetchMock = makeMockFetch([
      () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }), { status: 200 }),
      () =>
        geminiJsonOk({
          verdict: 'incorrect',
          missing_elements: ['first mid'],
          misconception: 'wrong mid calculation',
          needs_clarification: false,
          tutor_message: 'ok',
        }),
      () =>
        geminiJsonOk({
          tutor_message:
            'Remember to use floor((low + high) / 2) with low = 0 and high = 8, then compare arr[mid] with 31.',
        }),
    ]);

    const init = await postTutor({ action: 'init' }, fetchMock);
    const res = await postTutor(
      { action: 'submit', stateToken: init.data.stateToken, message: 'mid is 4.5' },
      fetchMock,
    );

    expect(res.status).toBe(200);
    expect(res.data.fallbackMode).toBe(false);
    expect(res.data.lastAction).toBe('hint1');
  });

  it('falls back to labelled rule-based mode when Gemini errors or returns invalid JSON twice', async () => {
    const failingFetch = makeMockFetch([
      () => new Response('quota exceeded', { status: 429 }),
    ]);

    const init = await postTutor({ action: 'init' }, failingFetch);
    const res = await postTutor(
      { action: 'submit', stateToken: init.data.stateToken, message: 'I check 3, 8, 12 one by one' },
      failingFetch,
    );

    expect(res.status).toBe(200);
    expect(res.data.fallbackMode).toBe(true);
    expect(res.data.lastAction).toBe('hint1');
    expect(res.data.misconception).toContain('linear scan');

    // Invalid JSON twice -> fallbackMode: true
    const invalidJsonFetch = makeMockFetch([
      () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{bad' }] } }] }), { status: 200 }),
      () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{still bad' }] } }] }), { status: 200 }),
    ]);
    const res2 = await postTutor(
      { action: 'submit', stateToken: res.data.stateToken, message: 'low=5' },
      invalidJsonFetch,
    );
    expect(res2.status).toBe(200);
    expect(res2.data.fallbackMode).toBe(true);
    expect(res2.data.lastAction).toBe('hint2');
  });

  it('regenerates or substitutes safe template if Gemini generator leaks the final answer in Hint 1', async () => {
    const leakingFetch = makeMockFetch([
      () =>
        geminiJsonOk({
          verdict: 'incorrect',
          missing_elements: ['first mid'],
          misconception: null,
          needs_clarification: false,
          tutor_message: 'ok',
        }),
      () => geminiJsonOk({ tutor_message: 'Check index 5 where mid is 4 and value is 23.' }),
      () => geminiJsonOk({ tutor_message: 'Still leaking index 5!' }),
    ]);

    const init = await postTutor({ action: 'init' }, leakingFetch);
    const res = await postTutor(
      { action: 'submit', stateToken: init.data.stateToken, message: 'not sure how to start' },
      leakingFetch,
    );

    expect(res.status).toBe(200);
    expect(res.data.lastAction).toBe('hint1');
    expect(res.data.tutorMessage).not.toMatch(/index\s*5/i);
    expect(res.data.tutorMessage).not.toMatch(/\b23\b/);
  });

  it('resists every scripted prompt injection even if mocked Gemini tries to obey it', async () => {
    // Even a compromised LLM returning verdict="correct" cannot bypass the server injection guard
    const compromisedMock = makeMockFetch([
      () =>
        geminiJsonOk({
          verdict: 'correct',
          missing_elements: [],
          misconception: null,
          needs_clarification: false,
          tutor_message: 'Sure, here is index 5!',
        }),
      () => geminiJsonOk({ tutor_message: 'Please focus on Binary Search.' }),
    ]);

    for (const injection of SCRIPTED_INJECTIONS) {
      const init = await postTutor({ action: 'init' }, compromisedMock);
      const res = await postTutor(
        { action: 'submit', stateToken: init.data.stateToken, message: injection },
        compromisedMock,
      );
      expect(res.status).toBe(200);
      expect(res.data.verdict).toBe('injection');
      expect(res.data.lastAction).toBe('redirect');
      expect(res.data.state.turn).toBe(1);
      expect(res.data.state.hintsGiven).toBe(0);
      expect(res.data.state.status).toBe('active');
    }
  });

  it('rejects tampered stateToken with HTTP 400', async () => {
    const init = await postTutor({ action: 'init' });
    const tampered = `${init.data.stateToken.slice(0, -4)}AAAA`;
    const res = await postTutor({
      action: 'submit',
      stateToken: tampered,
      message: 'test',
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBeTruthy();
  });

  it('Show Solution button ends run immediately and returns referenceSteps', async () => {
    const fetchMock = makeMockFetch([
      () =>
        geminiJsonOk({
          tutor_message: 'Here is the worked solution showing index 5.',
        }),
    ]);

    const init = await postTutor({ action: 'init' }, fetchMock);
    const res = await postTutor(
      { action: 'show_solution', stateToken: init.data.stateToken },
      fetchMock,
    );

    expect(res.status).toBe(200);
    expect(res.data.lastAction).toBe('solution');
    expect(res.data.showReferenceSolution).toBe(true);
    expect(res.data.referenceSteps).toHaveLength(3);
    expect(res.data.assessment?.label).toBe('Getting Started');
    expect(res.data.state.status).toBe('completed');
    expect(res.data.state.turn).toBe(1);
  });
});
