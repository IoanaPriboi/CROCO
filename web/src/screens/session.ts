import type { Recorder, Session, TrialEvent } from '../contracts';
import { createRecorder } from '../capture/recorder';

export function createLiveRecorder(protocolId: 'draw-v1' | 'mvp-v1' | 'full-v1' | 'full-v2' | 'full-v3' = 'draw-v1'): Recorder {
  return createRecorder({
    schemaVersion: 1,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    protocolId,
    challengeSeed: crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff,
    inputMode: 'keyboard',
    viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 },
    gazeStatus: 'disabled',
  });
}

export function stopSession(recorder: Recorder): Session {
  let open: TrialEvent | null = null;
  for (const event of recorder.snapshot('running').events) {
    if (event.kind === 'trialStart') open = event;
    if (event.kind === 'trialEnd') open = null;
  }
  if (open) recorder.record({
    trialId: open.trialId, attempt: open.attempt, kind: 'trialEnd',
    data: { valid: false, reason: 'session-stopped' },
  });
  return recorder.snapshot('incomplete');
}
