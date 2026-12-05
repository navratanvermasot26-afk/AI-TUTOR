import type { TutorApiRequest, TutorApiResponse } from "../../shared/types.ts";

export async function sendTutorTurn(
  payload: TutorApiRequest
): Promise<TutorApiResponse> {
  const res = await fetch("/.netlify/functions/tutor", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as
    | TutorApiResponse
    | { error?: string }
    | null;

  if (!res.ok) {
    const message =
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  if (!data || !("stateToken" in data)) {
    throw new Error("Unexpected response from tutor service.");
  }

  return data;
}
