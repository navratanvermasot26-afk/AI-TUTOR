import crypto from 'node:crypto';
import { MAX_CLARIFICATIONS, MAX_HINTS, MAX_TURNS } from '../../../shared/conceptCard';
import type { RunState } from '../../../shared/types';

export const STATE_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface SignedPayload {
  v: 1;
  state: RunState;
  exp: number;
}

export class StateTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StateTokenError';
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signData(encodedPayload: string, secret: string): string {
  return base64UrlEncode(
    crypto.createHmac('sha256', secret).update(encodedPayload).digest(),
  );
}

function isValidRunState(obj: unknown): obj is RunState {
  if (!obj || typeof obj !== 'object') return false;
  const s = obj as Record<string, unknown>;
  if (typeof s.runId !== 'string' || s.runId.length < 4) return false;
  if (
    typeof s.turn !== 'number' ||
    !Number.isInteger(s.turn) ||
    s.turn < 0 ||
    s.turn > MAX_TURNS
  ) {
    return false;
  }
  if (
    typeof s.hintsGiven !== 'number' ||
    !Number.isInteger(s.hintsGiven) ||
    s.hintsGiven < 0 ||
    s.hintsGiven > MAX_HINTS
  ) {
    return false;
  }
  if (typeof s.clarificationUsed !== 'boolean') return false;
  if (s.clarificationUsed && s.hintsGiven > MAX_CLARIFICATIONS && s.hintsGiven > 1) {
    return false;
  }
  if (s.status !== 'active' && s.status !== 'completed') return false;
  if (typeof s.createdAt !== 'number' || !Number.isFinite(s.createdAt)) return false;
  if (!Array.isArray(s.history)) return false;
  if (s.history.length !== s.turn) return false;
  return true;
}

export function signRunState(
  state: RunState,
  secret: string,
  now = Date.now(),
  ttlMs = STATE_TOKEN_TTL_MS,
): string {
  if (!secret || secret.length < 8) {
    throw new Error('STATE_SECRET must be configured with at least 8 characters.');
  }
  const payload: SignedPayload = {
    v: 1,
    state,
    exp: now + ttlMs,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = signData(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyRunState(
  token: string,
  secret: string,
  now = Date.now(),
): RunState {
  if (!secret || secret.length < 8) {
    throw new Error('STATE_SECRET must be configured with at least 8 characters.');
  }
  if (!token || typeof token !== 'string') {
    throw new StateTokenError('Missing state token.');
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new StateTokenError('Malformed state token.');
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    throw new StateTokenError('Malformed state token.');
  }

  const expectedSig = signData(encoded, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new StateTokenError('Invalid state token signature.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlDecode(encoded));
  } catch {
    throw new StateTokenError('Corrupted state token payload.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new StateTokenError('Invalid state token payload.');
  }
  const p = parsed as Partial<SignedPayload>;
  if (p.v !== 1 || typeof p.exp !== 'number' || !isValidRunState(p.state)) {
    throw new StateTokenError('Invalid state structure.');
  }
  if (now > p.exp) {
    throw new StateTokenError('State token has expired.');
  }

  return p.state;
}
