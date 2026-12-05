import Ajv2020 from 'ajv/dist/2020';
import type { ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';
import sessionSchema from '../../../contracts/session-v1.schema.json';
import type { ProtocolId, Session, TrialId } from '../contracts';

export const MAX_EVENTS = 100000;
export const MAX_BYTES = 5 * 1024 * 1024;

export const PROTOCOL_TRIALS: Record<ProtocolId, readonly TrialId[]> = {
  'draw-v1': ['tree1'],
  'mvp-v1': ['tree1', 'tracking', 'tree2'],
  'full-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
  'full-v2': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
  'full-v3': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
  'full-gaze-v1': ['tree1', 'tracking', 'tree2', 'text', 'loading'],
};

const PREFIX = 'This file is not a valid CROCO session';

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const checkSchema = ajv.compile(sessionSchema);

function fail(detail: string): never {
  throw new Error(`${PREFIX}: ${detail}`);
}

function describeErrors(errors: ErrorObject[] | null | undefined): string {
  if (!errors || errors.length === 0) return 'it does not match the session schema.';
  // Branch errors from if/then/oneOf repeat the real cause; show the most specific ones.
  const useful = errors.filter((e) => !['if', 'oneOf', 'allOf'].includes(e.keyword));
  const shown = (useful.length > 0 ? useful : errors).slice(0, 3).map((e) => {
    const where = e.instancePath ? e.instancePath.slice(1).replace(/\//g, '.') : 'session';
    if (e.keyword === 'additionalProperties') {
      return `${where} has unknown field "${String(e.params.additionalProperty)}"`;
    }
    return `${where} ${e.message ?? 'is invalid'}`;
  });
  return `${shown.join('; ')}.`;
}

/** Throws if any number anywhere in the value is NaN or Infinity. */
function assertFinite(value: unknown, path: string): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(`${path} is not a finite number.`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertFinite(item, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) assertFinite(child, `${path}.${key}`);
  }
}

/** Temporal, protocol and attempt rules from contracts/README.md (Protocol and lifecycle). */
export function checkLifecycle(session: Session): void {
  const required = PROTOCOL_TRIALS[session.protocolId];
  let lastTime = -1;
  let open: { trialId: TrialId; attempt: number } | null = null;
  const lastAttempt = new Map<TrialId, number>();
  const lastValid = new Map<TrialId, boolean>();
  let lastIndex = -1;
  let startedAt = 0;
  let reminderSeen = false;

  session.events.forEach((event, i) => {
    const at = `events[${i}]`;
    if (event.tMs < lastTime) fail(`${at} has a timestamp earlier than the previous event.`);
    lastTime = event.tMs;
    if (event.kind === 'cursorSample' && event.data?.known === true && Number(event.data.observedAtMs) > event.tMs) {
      fail(`${at} samples a cursor observation from the future.`);
    }
    const index = required.indexOf(event.trialId);
    if (index < 0) fail(`${at} uses trial "${event.trialId}", which is not part of ${session.protocolId}.`);

    if (event.kind === 'trialStart') {
      if (open) fail(`${at} starts a trial while ${open.trialId} attempt ${open.attempt} is still open.`);
      const expected = (lastAttempt.get(event.trialId) ?? 0) + 1;
      if (event.attempt !== expected) {
        fail(`${at} starts ${event.trialId} attempt ${event.attempt}; expected attempt ${expected}.`);
      }
      if (index < lastIndex || index > lastIndex + 1) fail(`${at} starts ${event.trialId} out of protocol order.`);
      if (index > lastIndex && index > 0 && lastValid.get(required[index - 1]) !== true) {
        fail(`${at} starts ${event.trialId} before ${required[index - 1]} ended validly.`);
      }
      open = { trialId: event.trialId, attempt: event.attempt };
      startedAt = event.tMs; reminderSeen = false;
      lastAttempt.set(event.trialId, event.attempt);
      lastValid.set(event.trialId, false);
      lastIndex = index;
      return;
    }
    if (!open || open.trialId !== event.trialId || open.attempt !== event.attempt) {
      fail(`${at} (${event.kind}) is outside an active attempt of ${event.trialId}.`);
    }
    if (event.kind === 'drawingReminder') {
      if (reminderSeen || event.tMs - startedAt < 30000 || Number(event.data?.elapsedMs) > event.tMs - startedAt) {
        fail(`${at} has a premature, duplicated or inconsistent drawing reminder.`);
      }
      reminderSeen = true;
    }
    if (event.kind === 'trialEnd') {
      lastValid.set(event.trialId, event.data?.valid === true);
      open = null;
    }
  });

  if (session.status !== 'running' && open) {
    fail(`status is "${session.status}" but an attempt is still open.`);
  }
  if (session.status === 'complete') {
    const missing = required.filter((trial) => lastValid.get(trial) !== true);
    if (missing.length > 0) {
      fail(`status is "complete" but these trials did not end validly: ${missing.join(', ')}.`);
    }
  }
}

/** Full validation: finite numbers, size limits, JSON schema, then lifecycle. */
export function validateSession(value: unknown): Session {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail('expected a JSON object.');
  }
  const events = (value as { events?: unknown }).events;
  if (Array.isArray(events) && events.length > MAX_EVENTS) {
    fail(`it has ${events.length} events; the limit is ${MAX_EVENTS}.`);
  }
  assertFinite(value, 'session');
  if (!checkSchema(value)) fail(describeErrors(checkSchema.errors));
  const session = value as Session;
  checkLifecycle(session);
  return session;
}
