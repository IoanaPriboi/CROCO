import { describe, expect, it } from 'vitest';
import { createRandomTarget } from './randomTarget';

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot((a.x - b.x) * 5, (a.y - b.y) * 3) / Math.sqrt(34);

describe('randomized target', () => {
  it('reproduces a seed/attempt without depending on previous frame calls', () => {
    const first = createRandomTarget(2026, 1), again = createRandomTarget(2026, 1);
    for (const t of [19999, 50, 14500, 0, 6700, 10200]) {
      expect(first.targetAt(t)).toEqual(again.targetAt(t));
    }
    expect(first.jumpTimesMs).toEqual(again.jumpTimesMs);
    expect(first.targetAt(-1)).toEqual(first.targetAt(0));
    expect(first.targetAt(Number.NaN)).toEqual(first.targetAt(0));
    expect(first.targetAt(22000)).toEqual(first.targetAt(20000));
  });

  it('varies position and jump times for equal-parity seeds and for retries', () => {
    const seeds = Array.from({ length: 64 }, (_, i) => i * 2);
    expect(new Set(seeds.map(s => JSON.stringify(createRandomTarget(s).targetAt(500)))).size).toBe(64);
    expect(new Set(seeds.map(s => JSON.stringify(createRandomTarget(s).jumpTimesMs))).size).toBeGreaterThan(50);
    expect(createRandomTarget(0, 1).targetAt(500)).not.toEqual(createRandomTarget(0, 2).targetAt(500));
  });

  it('keeps centers visible, drift slow, and exactly two bounded jumps', () => {
    for (const seed of [0, 1, 2147483647, ...Array.from({ length: 30 }, (_, i) => i * 7919)]) {
      const path = createRandomTarget(seed);
      const [first, second] = path.jumpTimesMs;
      expect(first).toBeGreaterThanOrEqual(6000); expect(first).toBeLessThanOrEqual(8000);
      expect(second).toBeGreaterThanOrEqual(13000); expect(second).toBeLessThanOrEqual(15000);
      expect([path.phaseAt(first - 1), path.phaseAt(first), path.phaseAt(second - 1), path.phaseAt(second)]).toEqual([0, 1, 1, 2]);
      for (const jump of path.jumpTimesMs) {
        const length = distance(path.targetAt(jump - .0001), path.targetAt(jump));
        expect(length).toBeGreaterThanOrEqual(.25 - 1e-8);
        expect(length).toBeLessThanOrEqual(.45 + 1e-8);
      }
      let before = path.targetAt(0);
      for (let t = 16; t <= 20000; t += 16) {
        const point = path.targetAt(t);
        expect(point.x).toBeGreaterThanOrEqual(.12); expect(point.x).toBeLessThanOrEqual(.88);
        expect(point.y).toBeGreaterThanOrEqual(.12); expect(point.y).toBeLessThanOrEqual(.88);
        if (path.phaseAt(t) === path.phaseAt(t - 16)) {
          expect(distance(before, point) / .016).toBeLessThanOrEqual(.15000001);
        }
        before = point;
      }
    }
  });
});
