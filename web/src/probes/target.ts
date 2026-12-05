/** Target algorithm v1 from contracts/README.md. Changing it requires a new protocolId. */
export const TRACKING_DURATION_MS = 20000;
export const PHASE_MS = 7000;
export const TARGET_DIAMETER_PX = 20;
const CENTERS: readonly [number, number][] = [
  [0.25, 0.35],
  [0.7, 0.65],
  [0.35, 0.7],
];

export function clampActiveMs(activeMs: number): number {
  if (!Number.isFinite(activeMs) || activeMs < 0) return 0;
  return Math.min(activeMs, TRACKING_DURATION_MS);
}

export function phaseAt(activeMs: number): 0 | 1 | 2 {
  const t = clampActiveMs(activeMs);
  return t < PHASE_MS ? 0 : t < 2 * PHASE_MS ? 1 : 2;
}

export function targetAt(activeMs: number, seed: number): { x: number; y: number } {
  const t = clampActiveMs(activeMs);
  const phase = phaseAt(t);
  const [cx, cy] = CENTERS[phase];
  const u = (t - phase * PHASE_MS) / 1000;
  const direction = seed % 2 === 0 ? 1 : -1;
  return {
    x: cx + direction * 0.08 * Math.sin((2 * Math.PI * u) / 6),
    y: cy + 0.06 * Math.sin((2 * Math.PI * u) / 4),
  };
}
