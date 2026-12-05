import type { TutorApiRequest, TutorApiResponse } from '../../shared/types';

const ENDPOINT = '/.netlify/functions/tutor';

async function callTutorApi(payload: TutorApiRequest): Promise<TutorApiResponse> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as TutorApiResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export function initRun(): Promise<TutorApiResponse> {
  return callTutorApi({ action: 'init' });
}

export function submitLearnerMessage(
  stateToken: string,
  message: string,
): Promise<TutorApiResponse> {
  return callTutorApi({
    action: 'submit',
    stateToken,
    message,
  });
}

export function requestSolution(stateToken: string): Promise<TutorApiResponse> {
  return callTutorApi({
    action: 'show_solution',
    stateToken,
  });
}
