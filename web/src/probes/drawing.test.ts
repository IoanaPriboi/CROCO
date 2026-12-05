import { describe, expect, it, vi } from 'vitest';
import type { TrialEvent } from '../contracts';
import { createDrawingController } from './drawing';
import { normalizePoint, sizeChanged } from './geometry';

const rect = { left: 100, top: 50, width: 600, height: 360 };
const at = (x: number, y: number, pointerId = 1, pointerType = 'mouse') => ({
  pointerId,
  pointerType,
  clientX: rect.left + x * rect.width,
  clientY: rect.top + y * rect.height,
  button: 0,
});

function setup() {
  const events: Omit<TrialEvent, 'tMs'>[] = [];
  const onComplete = vi.fn();
  const c = createDrawingController({
    trialId: 'tree1',
    attempt: 2,
    record: (e) => events.push(e),
    onComplete,
  });
  return { c, events, onComplete, kinds: () => events.map((e) => e.kind) };
}

describe('geometry', () => {
  it('normalizes and clamps to the surface', () => {
    expect(normalizePoint(400, 230, rect)).toEqual({ x: 0.5, y: 0.5 });
    expect(normalizePoint(0, 1000, rect)).toEqual({ x: 0, y: 1 });
    expect(normalizePoint(10, 10, { ...rect, width: 0 }).x).toBe(0);
  });
  it('ignores sub-pixel size jitter', () => {
    expect(sizeChanged({ width: 600, height: 360 }, { width: 600.3, height: 360 })).toBe(false);
    expect(sizeChanged({ width: 600, height: 360 }, { width: 500, height: 300 })).toBe(true);
  });
});

describe('drawing controller', () => {
  it('records nothing before Start and ignores hover', () => {
    const { c, events } = setup();
    expect(c.pointerDown(at(0.1, 0.1), rect)).toBe(false);
    expect(c.start({ width: 600, height: 360 })).toBe(true);
    c.pointerMove(at(0.2, 0.2), rect);
    expect(events.map((e) => e.kind)).toEqual(['trialStart']);
    expect(events[0]).toEqual({ trialId: 'tree1', attempt: 2, kind: 'trialStart', data: { width: 600, height: 360 } });
  });

  it('refuses a zero-size surface and a second start', () => {
    const { c, events } = setup();
    expect(c.start({ width: 0, height: 360 })).toBe(false);
    expect(c.start({ width: 600, height: 360 })).toBe(true);
    expect(c.start({ width: 600, height: 360 })).toBe(false);
    expect(events).toHaveLength(1);
  });

  it('separates two strokes with normalized points', () => {
    const { c, events } = setup();
    c.start({ width: 600, height: 360 });
    c.pointerDown(at(0.1, 0.2), rect);
    c.pointerMove(at(0.15, 0.25), rect);
    c.pointerUp(at(0.2, 0.3), rect);
    c.pointerDown(at(0.5, 0.5), rect);
    c.pointerUp(at(0.6, 0.5), rect);
    const pointer = events.filter((e) => e.kind.startsWith('pointer'));
    expect(pointer.map((e) => e.strokeId)).toEqual([1, 1, 1, 2, 2]);
    expect(pointer[0]).toMatchObject({ x: 0.1, y: 0.2, pointerType: 'mouse' });
    expect(pointer[1].x).toBeCloseTo(0.15);
    expect(c.strokes).toHaveLength(2);
  });

  it('allows only one active pointer and ignores non-primary mouse buttons', () => {
    const { c, events } = setup();
    c.start({ width: 600, height: 360 });
    expect(c.pointerDown({ ...at(0.1, 0.1), button: 2 }, rect)).toBe(false);
    expect(c.pointerDown(at(0.1, 0.1, 1, 'touch'), rect)).toBe(true);
    expect(c.pointerDown(at(0.3, 0.3, 2, 'touch'), rect)).toBe(false);
    expect(c.pointerMove(at(0.4, 0.4, 2, 'touch'), rect)).toBe(false);
    expect(events.filter((e) => e.kind === 'pointerDown')).toHaveLength(1);
  });

  it('keeps Done disabled until a nonzero-length segment exists', () => {
    const { c, onComplete } = setup();
    c.start({ width: 600, height: 360 });
    expect(c.done()).toBe(false);
    c.pointerDown(at(0.1, 0.1), rect);
    c.pointerUp(at(0.1, 0.1), rect); // a tap, zero length
    expect(c.canFinish).toBe(false);
    c.pointerDown(at(0.2, 0.2), rect);
    expect(c.canFinish).toBe(false); // stroke still open
    c.pointerMove(at(0.3, 0.2), rect);
    c.pointerUp(at(0.3, 0.2), rect);
    expect(c.canFinish).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('Done records a valid trialEnd before the single callback', () => {
    const { c, events, onComplete } = setup();
    onComplete.mockImplementation(() => {
      expect(events[events.length - 1]).toMatchObject({ kind: 'trialEnd', data: { valid: true, reason: null } });
    });
    c.start({ width: 600, height: 360 });
    c.pointerDown(at(0.1, 0.1), rect);
    c.pointerUp(at(0.2, 0.1), rect);
    expect(c.done()).toBe(true);
    expect(c.done()).toBe(false);
    c.hidden();
    c.pointerDown(at(0.5, 0.5), rect);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ valid: true, reason: null });
    expect(events.filter((e) => e.kind === 'trialEnd')).toHaveLength(1);
    expect(events[events.length - 1].kind).toBe('trialEnd');
  });

  it('cancel closes the stroke and the next stroke gets a new id', () => {
    const { c, events } = setup();
    c.start({ width: 600, height: 360 });
    c.pointerDown(at(0.1, 0.1, 5, 'pen'), rect);
    c.pointerMove(at(0.2, 0.1, 5, 'pen'), rect);
    c.pointerCancel({ pointerId: 5 });
    expect(events[events.length - 1]).toEqual({
      trialId: 'tree1', attempt: 2, kind: 'pointerCancel', pointerType: 'pen', strokeId: 1, data: { reason: 'pointer-cancelled' },
    });
    c.pointerMove(at(0.3, 0.1, 5, 'pen'), rect);
    c.pointerDown(at(0.4, 0.4, 6, 'pen'), rect);
    expect(events[events.length - 1]).toMatchObject({ kind: 'pointerDown', strokeId: 2 });
  });

  it('resize ends the attempt invalidly and closes an open stroke', () => {
    const { c, kinds, events, onComplete } = setup();
    c.start({ width: 600, height: 360 });
    c.pointerDown(at(0.1, 0.1), rect);
    c.resized({ width: 500, height: 300 });
    expect(kinds()).toEqual(['trialStart', 'pointerDown', 'resize', 'pointerCancel', 'trialEnd']);
    expect(events[4].data).toEqual({ valid: false, reason: 'surface-resized' });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'surface-resized' });
    c.resized({ width: 400, height: 240 });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('hidden tab ends the attempt invalidly', () => {
    const { c, kinds, onComplete } = setup();
    c.start({ width: 600, height: 360 });
    c.hidden();
    expect(kinds()).toEqual(['trialStart', 'visibility', 'trialEnd']);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'tab-hidden' });
  });

  it('ignores resize and hidden before Start', () => {
    const { c, events, onComplete } = setup();
    c.hidden();
    c.resized({ width: 1, height: 1 });
    expect(events).toHaveLength(0);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('dispose is silent and stops all recording', () => {
    const { c, events, onComplete } = setup();
    c.start({ width: 600, height: 360 });
    c.pointerDown(at(0.1, 0.1), rect);
    c.dispose();
    c.pointerMove(at(0.2, 0.2), rect);
    c.hidden();
    c.done();
    expect(events.map((e) => e.kind)).toEqual(['trialStart', 'pointerDown']);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
