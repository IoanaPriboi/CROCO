import { describe, expect, it } from 'vitest';
import type { Session } from '../contracts';
import { createRecorder } from './recorder';
import { validateSession } from './validation';

const meta: Omit<Session, 'events' | 'status'> = {
  schemaVersion: 1,
  id: 'test-recorder',
  createdAt: '2026-12-05T12:00:00Z',
  protocolId: 'draw-v1',
  challengeSeed: 7,
  inputMode: 'keyboard',
  viewport: { width: 1280, height: 800, dpr: 1 },
  gazeStatus: 'disabled',
};

function fakeClock(values: number[]) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe('createRecorder', () => {
  it('uses relative, nondecreasing timestamps from one clock', () => {
    // origin 1000, then 1010, 1005 (clock went back), 1030
    const rec = createRecorder(meta, fakeClock([1000, 1010, 1005, 1030]));
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'pointerDown', x: 0.1, y: 0.1, pointerType: 'mouse', strokeId: 1 });
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'pointerUp', x: 0.2, y: 0.1, pointerType: 'mouse', strokeId: 1 });
    expect(rec.snapshot('running').events.map((e) => e.tMs)).toEqual([10, 10, 30]);
  });

  it('nowMs never decreases and ignores non-finite clock values', () => {
    const rec = createRecorder(meta, fakeClock([0, 50, 20, Number.NaN, 60]));
    expect([rec.nowMs(), rec.nowMs(), rec.nowMs(), rec.nowMs()]).toEqual([50, 50, 50, 60]);
  });

  it('copies data defensively and snapshots are independent', () => {
    const rec = createRecorder(meta, fakeClock([0, 1, 2]));
    const data = { width: 600, height: 360 };
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data });
    data.width = 1;
    const first = rec.snapshot('running');
    first.events[0].data!.height = 2;
    first.events.push({ trialId: 'tree1', attempt: 1, kind: 'trialEnd', tMs: 5 });
    first.viewport.width = 3;
    const second = rec.snapshot('running');
    expect(second.events).toHaveLength(1);
    expect(second.events[0].data).toEqual({ width: 600, height: 360 });
    expect(second.viewport.width).toBe(1280);
  });

  it('snapshot does not stop recording or invent events', () => {
    const rec = createRecorder(meta, fakeClock([0, 1, 2, 3]));
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
    expect(rec.snapshot('incomplete').events).toHaveLength(1);
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialEnd', data: { valid: false, reason: 'session-stopped' } });
    const snap = rec.snapshot('incomplete');
    expect(snap.events.map((e) => e.kind)).toEqual(['trialStart', 'trialEnd']);
    expect(snap.status).toBe('incomplete');
    expect(() => validateSession(snap)).not.toThrow();
  });

  it('derives inputMode from recorded pointer types', () => {
    const rec = createRecorder({ ...meta, inputMode: 'mouse' }, fakeClock([0]));
    expect(rec.snapshot('running').inputMode).toBe('keyboard');
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'pointerDown', x: 0, y: 0, pointerType: 'pen', strokeId: 1 });
    expect(rec.snapshot('running').inputMode).toBe('pen');
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'pointerMove', x: 0, y: 0, pointerType: 'mouse', strokeId: 1 });
    expect(rec.snapshot('running').inputMode).toBe('mixed');
  });

  it('does not write undefined optional fields', () => {
    const rec = createRecorder(meta, fakeClock([0]));
    rec.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', x: undefined, data: { width: 1, height: 1 } });
    expect(Object.keys(rec.snapshot('running').events[0])).toEqual(['trialId', 'attempt', 'kind', 'tMs', 'data']);
  });
});
