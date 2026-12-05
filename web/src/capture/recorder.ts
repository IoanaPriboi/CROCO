import type {
  InputMode,
  Recorder,
  Scalar,
  Session,
  SessionStatus,
  TrialEvent,
} from '../contracts';

type PointerKind = NonNullable<TrialEvent['pointerType']>;
type RecorderMeta = Omit<Session, 'events' | 'status'>;

/** Copies an event so later caller mutations cannot change recorded history. */
export function copyEvent(event: TrialEvent): TrialEvent {
  const copy: TrialEvent = {
    trialId: event.trialId,
    attempt: event.attempt,
    kind: event.kind,
    tMs: event.tMs,
  };
  if (event.x !== undefined) copy.x = event.x;
  if (event.y !== undefined) copy.y = event.y;
  if (event.strokeId !== undefined) copy.strokeId = event.strokeId;
  if (event.pointerType !== undefined) copy.pointerType = event.pointerType;
  if (event.data !== undefined) {
    const data: Record<string, Scalar> = {};
    for (const [key, value] of Object.entries(event.data)) data[key] = value;
    copy.data = data;
  }
  return copy;
}

export function deriveInputMode(pointerTypes: ReadonlySet<PointerKind>): InputMode {
  if (pointerTypes.size === 0) return 'keyboard';
  if (pointerTypes.size > 1) return 'mixed';
  return [...pointerTypes][0];
}

function copyMeta(meta: RecorderMeta): RecorderMeta {
  return { ...meta, viewport: { ...meta.viewport } };
}

/**
 * One recorder per session. All timestamps come from a single monotonic clock:
 * tMs = clock() - clock() at creation, never decreasing.
 */
export function createRecorder(
  meta: RecorderMeta,
  clock: () => number = () => performance.now(),
): Recorder {
  const baseMeta = copyMeta(meta);
  const origin = clock();
  const events: TrialEvent[] = [];
  const pointerTypes = new Set<PointerKind>();
  let lastMs = 0;

  const nowMs = (): number => {
    const elapsed = clock() - origin;
    if (Number.isFinite(elapsed) && elapsed > lastMs) lastMs = elapsed;
    return lastMs;
  };

  const record: Recorder['record'] = (event) => {
    const stored = copyEvent({ ...event, tMs: nowMs() });
    if (stored.pointerType) pointerTypes.add(stored.pointerType);
    events.push(stored);
  };

  const snapshot = (status: SessionStatus): Session => ({
    ...copyMeta(baseMeta),
    inputMode: deriveInputMode(pointerTypes),
    events: events.map(copyEvent),
    status,
  });

  return { record, nowMs, snapshot };
}
