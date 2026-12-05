import { describe, expect, it } from 'vitest';
import { phaseAt, targetAt } from './target';

describe('targetAt', () => {
  it('uses the phase centers at each phase boundary', () => {
    expect(targetAt(0, 2)).toEqual({ x: 0.25, y: 0.35 });
    expect(targetAt(7000, 2)).toEqual({ x: 0.7, y: 0.65 });
    expect(targetAt(14000, 2)).toEqual({ x: 0.35, y: 0.7 });
  });

  it('switches phase exactly at 7000 and 14000 ms', () => {
    expect([0, 6999, 7000, 13999, 14000, 20000].map(phaseAt)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('matches the contract formula inside a phase', () => {
    const u = 6999 / 1000;
    const p = targetAt(6999, 4);
    expect(p.x).toBeCloseTo(0.25 + 0.08 * Math.sin((2 * Math.PI * u) / 6), 12);
    expect(p.y).toBeCloseTo(0.35 + 0.06 * Math.sin((2 * Math.PI * u) / 4), 12);
    const q = targetAt(13999, 4);
    expect(q.x).toBeCloseTo(0.7 + 0.08 * Math.sin((2 * Math.PI * u) / 6), 12);
    const r = targetAt(20000, 4);
    expect(r.x).toBeCloseTo(0.35 + 0.08 * Math.sin((2 * Math.PI * 6) / 6), 12);
    expect(r.y).toBeCloseTo(0.7 + 0.06 * Math.sin((2 * Math.PI * 6) / 4), 12);
  });

  it('clamps time to [0, 20000]', () => {
    expect(targetAt(-50, 1)).toEqual(targetAt(0, 1));
    expect(targetAt(25000, 1)).toEqual(targetAt(20000, 1));
    expect(targetAt(Number.NaN, 1)).toEqual(targetAt(0, 1));
  });

  it('is deterministic and the seed only sets the x direction', () => {
    for (const t of [500, 1500, 8200, 15100]) {
      expect(targetAt(t, 10)).toEqual(targetAt(t, 42));
      const even = targetAt(t, 10);
      const odd = targetAt(t, 11);
      expect(odd.y).toBe(even.y);
      const center = phaseAt(t) === 0 ? 0.25 : phaseAt(t) === 1 ? 0.7 : 0.35;
      expect(odd.x - center).toBeCloseTo(-(even.x - center), 12);
    }
  });

  it('stays inside [0, 1]', () => {
    for (let t = 0; t <= 20000; t += 17) {
      for (const seed of [0, 1]) {
        const { x, y } = targetAt(t, seed);
        expect(x >= 0 && x <= 1 && y >= 0 && y <= 1).toBe(true);
      }
    }
  });
});
