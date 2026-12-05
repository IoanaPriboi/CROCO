/** Shared probe geometry: 600x360 CSS px desktop surface, 5:3 aspect. */
export const SURFACE_WIDTH = 600;
export const SURFACE_HEIGHT = 360;

export type Rect = { left: number; top: number; width: number; height: number };
export type Point = { x: number; y: number };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Client coordinates to [0,1] relative to the surface box, clamped at the edge. */
export function normalizePoint(clientX: number, clientY: number, rect: Rect): Point {
  const x = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
  const y = rect.height > 0 ? (clientY - rect.top) / rect.height : 0;
  return { x: clamp01(Number.isFinite(x) ? x : 0), y: clamp01(Number.isFinite(y) ? y : 0) };
}

export function isInside(clientX: number, clientY: number, rect: Rect): boolean {
  return (
    clientX >= rect.left &&
    clientX <= rect.left + rect.width &&
    clientY >= rect.top &&
    clientY <= rect.top + rect.height
  );
}

/** True when the surface changed size enough to invalidate an attempt. */
export function sizeChanged(a: { width: number; height: number }, b: { width: number; height: number }): boolean {
  return Math.abs(a.width - b.width) > 0.5 || Math.abs(a.height - b.height) > 0.5;
}

export function asPointerType(type: string): 'mouse' | 'touch' | 'pen' {
  return type === 'touch' || type === 'pen' ? type : 'mouse';
}
