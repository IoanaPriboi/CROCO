import { describe, expect, it, vi } from 'vitest';
import type { TrialEvent } from '../contracts';
import { targetAt } from './target';
import { createTrackingController } from './tracking';

const rect = { left: 0, top: 0, width: 600, height: 360 };
const mouse = (x: number, y: number, pointerId = 1) => ({ pointerId, pointerType: 'mouse', clientX: x * 600, clientY: y * 360 });
const touch = (x: number, y: number, pointerId = 2) => ({ pointerId, pointerType: 'touch', clientX: x * 600, clientY: y * 360 });

function setup(seed = 3, targetMode: 'legacy-v1' | 'random-v1' = 'legacy-v1', attempt = 1) {
  const events: Omit<TrialEvent, 'tMs'>[] = [];
  const onComplete = vi.fn();
  const c = createTrackingController({ attempt, challengeSeed: seed, targetMode, record: (e) => events.push(e), onComplete });
  return { c, events, onComplete, kinds: () => events.map((e) => e.kind) };
}

/** Runs frames every `step` ms from start until the controller stops. */
function runFrames(c: ReturnType<typeof setup>['c'], start: number, step: number, until = 25000) {
  for (let t = start + step; t <= start + until; t += step) {
    if (!c.frame(t)) break;
  }
}

describe('tracking controller', () => {
  it('uses more than seed parity and records the randomized stimulus version', () => {
    const first = setup(10, 'random-v1'), second = setup(42, 'random-v1');
    first.c.start(rect, () => 0); second.c.start(rect, () => 0);
    expect(first.c.frame(100)).not.toEqual(second.c.frame(100));
    expect(first.events[0].data).toMatchObject({ trackingPresentation: 'random-waypoints-v1', durationMs: 20000, targetDiameterPx: 20 });
  });

  it('gives a retry a different target path', () => {
    const first = setup(0, 'random-v1', 1), retry = setup(0, 'random-v1', 2);
    first.c.start(rect, () => 0); retry.c.start(rect, () => 0);
    expect(first.c.frame(100)).not.toEqual(retry.c.frame(100));
  });

  it('records randomized jumps on the actual first frame after each planned boundary', () => {
    const { c, events, onComplete } = setup(42, 'random-v1');
    c.start(rect, () => 0);
    runFrames(c, 0, 137);
    const jumps = events.filter(e => e.kind === 'targetJump');
    expect(jumps).toHaveLength(2);
    jumps.forEach((jump, index) => {
      const planned = Number(jump.data?.plannedElapsedMs), actual = Number(jump.data?.elapsedMs);
      expect(planned).toBeGreaterThanOrEqual(index === 0 ? 6000 : 13000);
      expect(planned).toBeLessThanOrEqual(index === 0 ? 8000 : 15000);
      expect(actual).toBeGreaterThanOrEqual(planned);
      expect(actual - planned).toBeLessThan(137);
      expect(jump.data?.jumpIndex).toBe(index + 1);
      const sample = events[events.indexOf(jump) - 1];
      expect(sample.kind).toBe('targetSample');
      expect([sample.x, sample.y, sample.data?.elapsedMs]).toEqual([jump.x, jump.y, actual]);
    });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: true, reason: null });
  });

  it('has frame-rate-independent motion and still stops on a stalled browser', () => {
    const slow = setup(91, 'random-v1'), fast = setup(91, 'random-v1');
    slow.c.start(rect, () => 0); fast.c.start(rect, () => 0);
    for (let time = 20; time <= 10000; time += 20) {
      const position = fast.c.frame(time);
      if (time % 100 === 0) expect(slow.c.frame(time)).toEqual(position);
    }
    expect(fast.c.frame(10251)).toBeNull();
    expect(fast.onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'frame-stall' });
  });

  it('reads the start time after trialStart is recorded', () => {
    const order: string[] = [];
    const c = createTrackingController({
      attempt: 1,
      challengeSeed: 1,
      record: (e) => order.push(e.kind),
      onComplete: () => {},
    });
    c.start({ width: 600, height: 360 }, () => {
      order.push('clock');
      return 5;
    });
    expect(order).toEqual(['trialStart', 'clock']);
  });

  it('records nothing until Start', () => {
    const { c, events } = setup();
    expect(c.frame(16)).toBeNull();
    c.pointerMove(mouse(0.5, 0.5), rect);
    expect(events).toHaveLength(0);
  });

  it('logs one sample per rendered frame, two jumps and a valid end at 20000 ms', () => {
    const { c, events, onComplete } = setup(3);
    c.start({ width: 600, height: 360 }, () => 1000);
    runFrames(c, 1000, 100);
    const samples = events.filter((e) => e.kind === 'targetSample');
    expect(samples).toHaveLength(200);
    expect(samples[0]).toMatchObject({ ...targetAt(100, 3), data: { elapsedMs: 100 } });
    expect(samples[199].data).toEqual({ elapsedMs: 20000 });
    const jumps = events.filter((e) => e.kind === 'targetJump');
    expect(jumps.map((e) => e.data)).toEqual([
      { elapsedMs: 7000, jumpIndex: 1 },
      { elapsedMs: 14000, jumpIndex: 2 },
    ]);
    expect(jumps[0]).toMatchObject(targetAt(7000, 3));
    expect(events[events.length - 1]).toMatchObject({ kind: 'trialEnd', data: { valid: true, reason: null } });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: true, reason: null });
    expect(c.frame(30000)).toBeNull();
  });

  it('marks the first rendered frame after a jump even when frames skip the boundary', () => {
    const { c, events } = setup();
    c.start({ width: 600, height: 360 }, () => 0);
    for (let t = 200; t <= 6800; t += 200) c.frame(t);
    c.frame(7030);
    const jump = events.find((e) => e.kind === 'targetJump');
    expect(jump).toMatchObject({ ...targetAt(7030, 3), data: { elapsedMs: 7030, jumpIndex: 1 } });
  });

  it('ends invalidly on a frame gap above 250 ms and logs no invented samples', () => {
    const { c, events, onComplete } = setup();
    c.start({ width: 600, height: 360 }, () => 0);
    c.frame(16);
    expect(c.frame(16 + 251)).toBeNull();
    expect(events.filter((e) => e.kind === 'targetSample')).toHaveLength(1);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'frame-stall' });
  });

  it('tracks mouse hover without clicks and clears it on leave', () => {
    const { c, events } = setup();
    c.start({ width: 600, height: 360 }, () => 0);
    c.pointerMove(mouse(0.5, 0.25), rect);
    c.pointerGone({ pointerId: 1, pointerType: 'mouse' }, 'pointer-left');
    c.pointerGone({ pointerId: 1, pointerType: 'mouse' }, 'pointer-left');
    c.pointerMove(mouse(0.6, 0.25), rect);
    expect(events.slice(1)).toEqual([
      { trialId: 'tracking', attempt: 1, kind: 'pointerMove', x: 0.5, y: 0.25, pointerType: 'mouse' },
      { trialId: 'tracking', attempt: 1, kind: 'pointerCancel', pointerType: 'mouse', data: { reason: 'pointer-left' } },
      { trialId: 'tracking', attempt: 1, kind: 'pointerMove', x: 0.6, y: 0.25, pointerType: 'mouse' },
    ]);
    expect(events.every((e) => e.strokeId === undefined)).toBe(true);
  });

  it('records touch only while in contact', () => {
    const { c, kinds } = setup();
    c.start({ width: 600, height: 360 }, () => 0);
    c.pointerMove(touch(0.1, 0.1), rect);
    c.pointerDown(touch(0.2, 0.2), rect);
    c.pointerMove(touch(0.3, 0.2), rect);
    c.pointerUp(touch(0.3, 0.2), rect);
    c.pointerMove(touch(0.4, 0.2), rect);
    c.pointerDown(touch(0.5, 0.5), rect);
    c.pointerGone({ pointerId: 2, pointerType: 'touch' }, 'pointer-cancelled');
    c.pointerMove(touch(0.6, 0.5), rect);
    expect(kinds()).toEqual(['trialStart', 'pointerDown', 'pointerMove', 'pointerUp', 'pointerDown', 'pointerCancel']);
  });

  it('hidden tab and resize end the attempt invalidly once', () => {
    const a = setup();
    a.c.start({ width: 600, height: 360 }, () => 0);
    a.c.frame(16);
    a.c.hidden();
    a.c.resized({ width: 1, height: 1 });
    expect(a.kinds()).toEqual(['trialStart', 'targetSample', 'visibility', 'trialEnd']);
    expect(a.onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'tab-hidden' });

    const b = setup();
    b.c.start({ width: 600, height: 360 }, () => 0);
    b.c.resized({ width: 500, height: 300 });
    expect(b.kinds()).toEqual(['trialStart', 'resize', 'trialEnd']);
    expect(b.onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'surface-resized' });
  });

  it('dispose is silent', () => {
    const { c, kinds, onComplete } = setup();
    c.start({ width: 600, height: 360 }, () => 0);
    c.dispose();
    c.frame(16);
    c.pointerMove(mouse(0.5, 0.5), rect);
    c.hidden();
    expect(kinds()).toEqual(['trialStart']);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
