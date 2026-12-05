import crypto from "node:crypto";
import type { RunState } from "../../../shared/types.ts";

const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const DEV_FALLBACK_SECRET = "dev-insecure-local-state-secret-change-in-prod";

function getStateSecret(): string {
  const secret = process.env.STATE_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production" || process.env.NETLIFY === "true") {
    throw new Error("STATE_SECRET environment variable must be set (min 16 chars).");
  }
  return DEV_FALLBACK_SECRET;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}

function signPayload(encodedPayload: string, secret: string): string {
  const hmac = crypto.createHmac("sha256", secret).update(encodedPayload).digest();
  return toBase64Url(hmac);
}

export function signRunState(state: RunState, secretOverride?: string): string {
  const secret = secretOverride ?? getStateSecret();
  const payload = JSON.stringify(state);
  const encodedPayload = toBase64Url(payload);
  const signature = signPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export interface VerifyTokenResult {
  valid: boolean;
  state?: RunState;
  error?: string;
}

export function verifyRunState(
  token: string,
  options?: { secretOverride?: string; nowMs?: number; ttlMs?: number }
): VerifyTokenResult {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Missing state token." };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "Malformed state token." };
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return { valid: false, error: "Malformed state token." };
  }

  const secret = options?.secretOverride ?? getStateSecret();
  const expectedSig = signPayload(encodedPayload, secret);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, error: "Invalid state token signature." };
  }

  try {
    const rawJson = fromBase64Url(encodedPayload).toString("utf8");
    const parsed = JSON.parse(rawJson) as RunState;

    if (
      typeof parsed.runId !== "string" ||
      typeof parsed.turn !== "number" ||
      typeof parsed.hintsGiven !== "number" ||
      typeof parsed.clarificationUsed !== "boolean" ||
      !Array.isArray(parsed.history) ||
      (parsed.status !== "active" && parsed.status !== "completed") ||
      typeof parsed.issuedAt !== "number"
    ) {
      return { valid: false, error: "Corrupted state payload." };
    }

    if (parsed.turn < 0 || parsed.turn > 3 || parsed.hintsGiven < 0 || parsed.hintsGiven > 2) {
      return { valid: false, error: "State counters out of bounds." };
    }

    const nowMs = options?.nowMs ?? Date.now();
    const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
    if (nowMs - parsed.issuedAt > ttlMs) {
      return { valid: false, error: "State token has expired. Please start a new run." };
    }

    return { valid: true, state: parsed };
  } catch {
    return { valid: false, error: "Failed to decode state token." };
  }
}
