import type { Point } from './geometry';
import { clampActiveMs, TRACKING_DURATION_MS } from './target';

type Leg = { startMs: number; endMs: number; from: Point; to: Point };
type Phase = { legs: Leg[] };

// Reproducible stimulus randomness, not a secret or a cryptographic defense.
function randomSource(seed: number, attempt: number): () => number {
  let state = (seed ^ Math.imul(attempt, 0x9e3779b9)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const diagonalDistance = (a: Point, b: Point) =>
  Math.hypot((a.x - b.x) * 5, (a.y - b.y) * 3) / Math.sqrt(34);
const randomPoint = (random: () => number): Point => ({ x: .12 + .76 * random(), y: .12 + .76 * random() });

function destination(from: Point, min: number, max: number, random: () => number): Point {
  const allowed = (point: Point) => {
    const distance = diagonalDistance(from, point);
    return distance >= min && distance <= max;
  };
  for (let i = 0; i < 128; i++) {
    const point = randomPoint(random);
    if (allowed(point)) return point;
  }
  // Finite fallback grid covers both permitted distance bands from the inset.
  for (let x = 0; x <= 16; x++) {
    for (let y = 0; y <= 16; y++) {
      const point = { x: .12 + .76 * x / 16, y: .12 + .76 * y / 16 };
      if (allowed(point)) return point;
    }
  }
  throw new Error('No target destination within the protocol bounds.');
}

/** Build once per attempt. Sampling at any elapsed time does not consume RNG. */
export function createRandomTarget(seed: number, attempt = 1) {
  const random = randomSource(seed, attempt);
  const jumpTimesMs: readonly [number, number] = [
    6000 + Math.floor(random() * 2001), 13000 + Math.floor(random() * 2001),
  ];
  const boundaries = [0, ...jumpTimesMs, TRACKING_DURATION_MS];
  const phases: Phase[] = [];
  let point = randomPoint(random);
  for (let phase = 0; phase < 3; phase++) {
    if (phase > 0) point = destination(point, .25, .45, random);
    const endMs = boundaries[phase + 1];
    const legs: Leg[] = [];
    let time = boundaries[phase];
    while (time < endMs) {
      const remaining = endMs - time;
      const duration = remaining > 3200
        ? 1600 + random() * (Math.min(2200, remaining - 1600) - 1600)
        : remaining;
      const next = destination(point, .09, .16, random);
      const until = duration === remaining ? endMs : time + duration;
      legs.push({ startMs: time, endMs: until, from: point, to: next });
      time = until; point = next;
    }
    phases.push({ legs });
  }
  const phaseAt = (ms: number): 0 | 1 | 2 => {
    const time = clampActiveMs(ms);
    return time < jumpTimesMs[0] ? 0 : time < jumpTimesMs[1] ? 1 : 2;
  };
  return {
    jumpTimesMs,
    phaseAt,
    targetAt(ms: number): Point {
      const time = clampActiveMs(ms);
      const phase = phases[phaseAt(time)];
      const leg = phase.legs.find(item => time <= item.endMs) ?? phase.legs[phase.legs.length - 1];
      const u = Math.max(0, Math.min(1, (time - leg.startMs) / (leg.endMs - leg.startMs)));
      const fraction = u * u * (3 - 2 * u);
      return { x: leg.from.x + (leg.to.x - leg.from.x) * fraction,
        y: leg.from.y + (leg.to.y - leg.from.y) * fraction };
    },
  };
}
