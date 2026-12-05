import { expect, it } from 'vitest';
import { createRecorder } from '../capture/recorder';
import { parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import { stopSession } from './session';

function recorder() { return createRecorder(fixture as Session, () => 10); }
it('Stop before starting exports an empty incomplete session', () => {
  const result = stopSession(recorder());
  expect(result.events).toEqual([]);
  expect(parseSession(serializeSession(result)).status).toBe('incomplete');
});
it('Stop closes an active attempt once, even when called twice', () => {
  const r = recorder();
  r.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  stopSession(r);
  const result = stopSession(r);
  expect(result.events.filter(e => e.kind === 'trialEnd')).toHaveLength(1);
  expect(result.events.at(-1)?.data).toEqual({ valid: false, reason: 'session-stopped' });
  expect(parseSession(serializeSession(result)).status).toBe('incomplete');
});
it('Stop preserves a previous invalid end without writing another end', () => {
  const r = recorder();
  r.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  r.record({ trialId: 'tree1', attempt: 1, kind: 'trialEnd', data: { valid: false, reason: 'tab-hidden' } });
  expect(stopSession(r).events).toHaveLength(2);
});
