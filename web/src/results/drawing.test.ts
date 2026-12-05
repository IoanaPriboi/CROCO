import { describe, expect, it } from 'vitest';
import type { Session, TrialEvent } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import { drawingStrokes } from './drawing';

const event = (kind: TrialEvent['kind'], tMs: number, extra: Partial<TrialEvent> = {}): TrialEvent =>
  ({ trialId: 'tree1', attempt: 1, kind, tMs, ...extra });
const session = (events: TrialEvent[]): Session => ({ ...fixture, events } as Session);
const start = event('trialStart', 0, { data: { width: 600, height: 360 } });
const end = event('trialEnd', 100, { data: { valid: true, reason: null } });

describe('drawingStrokes', () => {
  it('keeps separate strokes separate, including after cancellation', () => {
    const events = [start,
      event('pointerDown', 10, { strokeId: 1, x: .1, y: .1 }),
      event('pointerMove', 20, { strokeId: 1, x: .2, y: .2 }),
      event('pointerCancel', 30, { strokeId: 1 }),
      event('pointerDown', 40, { strokeId: 2, x: .8, y: .8 }),
      event('pointerUp', 50, { strokeId: 2, x: .9, y: .9 }), end];
    expect(drawingStrokes(session(events), 'tree1').map(s => s.map(e => e.tMs))).toEqual([[10, 20], [40, 50]]);
    expect(events).toHaveLength(7);
  });
  it('does not fall back to an old valid attempt when the final attempt is invalid or open', () => {
    const first = [start, event('pointerDown', 10, { strokeId: 1, x: .1, y: .1 }), end];
    const second = event('trialStart', 200, { attempt: 2, data: { width: 600, height: 360 } });
    expect(drawingStrokes(session([...first, second]), 'tree1')).toEqual([]);
    expect(drawingStrokes(session([...first, second, event('trialEnd', 300, { attempt: 2, data: { valid: false, reason: 'tab-hidden' } })]), 'tree1')).toEqual([]);
  });
  it('selects only the final valid attempt and requested tree', () => {
    const events = [start, end,
      event('trialStart', 200, { attempt: 2 }),
      event('pointerDown', 210, { attempt: 2, strokeId: 1, x: .4, y: .5 }),
      event('pointerUp', 220, { attempt: 2, strokeId: 1, x: .6, y: .7 }),
      event('trialEnd', 250, { attempt: 2, data: { valid: true, reason: null } })];
    expect(drawingStrokes(session(events), 'tree1')[0].map(e => e.tMs)).toEqual([210, 220]);
    expect(drawingStrokes(session(events), 'tree2')).toEqual([]);
  });
});
