import type { RecordEvent, TrialOutcome } from '../contracts';
import { asPointerType, normalizePoint, type Point, type Rect } from './geometry';
import { phaseAt, targetAt, TRACKING_DURATION_MS } from './target';
import { createRandomTarget } from './randomTarget';

export const MAX_FRAME_GAP_MS = 250;

export type TrackingPointer = {
  pointerId: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  buttons?: number;
};

export type TrackingState = 'idle' | 'active' | 'ended' | 'disposed';

export type TrackingControllerOptions = {
  attempt: number;
  challengeSeed: number;
  targetMode?: 'legacy-v1' | 'random-v1';
  record: RecordEvent;
  onComplete: (outcome: TrialOutcome) => void;
  onChange?: () => void;
};

/**
 * Framework-free lifecycle of one tracking attempt. The component calls frame()
 * from requestAnimationFrame with performance.now(); only positions returned by
 * frame() are drawn and recorded as targetSample, so no unrendered point is logged.
 */
export function createTrackingController(options: TrackingControllerOptions) {
  const trialId = 'tracking' as const;
  const { attempt, challengeSeed } = options;
  const randomTarget = options.targetMode === 'random-v1' ? createRandomTarget(challengeSeed, attempt) : null;
  let state: TrackingState = 'idle';
  let surface: { width: number; height: number } | null = null;
  let startedAt = 0;
  let lastFrameAt = 0;
  let lastPhase = 0;
  let target: Point | null = null;
  // Pointer currently considered present on the surface (cleared on leave/cancel).
  let present: { pointerId: number } | null = null;

  const changed = () => options.onChange?.();

  const finish = (outcome: TrialOutcome) => {
    if (state !== 'active') return;
    state = 'ended';
    present = null;
    options.record({ trialId, attempt, kind: 'trialEnd', data: { valid: outcome.valid, reason: outcome.reason } });
    changed();
    options.onComplete(outcome);
  };

  const recordPointer = (
    kind: 'pointerDown' | 'pointerMove' | 'pointerUp',
    p: TrackingPointer,
    rect: Rect,
  ) => {
    const point = normalizePoint(p.clientX, p.clientY, rect);
    options.record({ trialId, attempt, kind, ...point, pointerType: asPointerType(p.pointerType) });
  };

  return {
    get state() {
      return state;
    },
    get surface() {
      return surface;
    },
    /** Last rendered target position, or null before the first frame. */
    get target() {
      return target;
    },

    /**
     * Called from the Start tracking click with the surface box and the clock
     * (performance.now, the recorder's clock). The start time is read after
     * trialStart is recorded, so recorded tMs never shows less than 20000 ms.
     */
    start(size: { width: number; height: number }, clock: () => number): boolean {
      if (state !== 'idle' || !(size.width > 0) || !(size.height > 0)) return false;
      state = 'active';
      surface = { width: size.width, height: size.height };
      lastPhase = 0;
      options.record({ trialId, attempt, kind: 'trialStart', data: { width: size.width, height: size.height,
        ...(randomTarget ? { trackingPresentation: 'random-waypoints-v1', durationMs: TRACKING_DURATION_MS, targetDiameterPx: 20 } : {}),
      } });
      startedAt = clock();
      lastFrameAt = startedAt;
      changed();
      return true;
    },

    /**
     * One animation frame. Returns the position to render now, or null when the
     * attempt is not active (ended, stalled or disposed).
     */
    frame(nowMs: number): Point | null {
      if (state !== 'active') return null;
      if (nowMs - lastFrameAt > MAX_FRAME_GAP_MS) {
        finish({ valid: false, reason: 'frame-stall' });
        return null;
      }
      lastFrameAt = Math.max(lastFrameAt, nowMs);
      const elapsedMs = Math.min(Math.max(0, nowMs - startedAt), TRACKING_DURATION_MS);
      const position = randomTarget ? randomTarget.targetAt(elapsedMs) : targetAt(elapsedMs, challengeSeed);
      target = position;
      options.record({ trialId, attempt, kind: 'targetSample', ...position, data: { elapsedMs } });
      const phase = randomTarget ? randomTarget.phaseAt(elapsedMs) : phaseAt(elapsedMs);
      if (phase > lastPhase) {
        lastPhase = phase;
        options.record({ trialId, attempt, kind: 'targetJump', ...position, data: { elapsedMs, jumpIndex: phase,
          ...(randomTarget ? { plannedElapsedMs: randomTarget.jumpTimesMs[phase - 1] } : {}),
        } });
      }
      if (elapsedMs >= TRACKING_DURATION_MS) {
        finish({ valid: true, reason: null });
      } else {
        changed();
      }
      return position;
    },

    pointerDown(p: TrackingPointer, rect: Rect) {
      if (state !== 'active') return;
      if (p.pointerType === 'mouse') return; // mouse is tracked by hover, no click needed
      if (present && present.pointerId !== p.pointerId) return;
      present = { pointerId: p.pointerId };
      recordPointer('pointerDown', p, rect);
    },

    pointerMove(p: TrackingPointer, rect: Rect) {
      if (state !== 'active') return;
      if (p.pointerType === 'mouse') {
        if (present && present.pointerId !== p.pointerId) return;
        present = { pointerId: p.pointerId };
        recordPointer('pointerMove', p, rect);
        return;
      }
      // Touch and pen contribute only while in contact.
      if (!present || present.pointerId !== p.pointerId) return;
      recordPointer('pointerMove', p, rect);
    },

    pointerUp(p: TrackingPointer, rect: Rect) {
      if (state !== 'active' || p.pointerType === 'mouse') return;
      if (!present || present.pointerId !== p.pointerId) return;
      recordPointer('pointerUp', p, rect);
      present = null;
    },

    /** pointerleave or pointercancel: clears the pointer until it returns. */
    pointerGone(p: { pointerId: number; pointerType: string }, reason: 'pointer-left' | 'pointer-cancelled') {
      if (state !== 'active' || !present || present.pointerId !== p.pointerId) return;
      present = null;
      options.record({ trialId, attempt, kind: 'pointerCancel', pointerType: asPointerType(p.pointerType), data: { reason } });
    },

    resized(size: { width: number; height: number }) {
      if (state !== 'active') return;
      options.record({ trialId, attempt, kind: 'resize', data: { width: size.width, height: size.height } });
      finish({ valid: false, reason: 'surface-resized' });
    },

    hidden() {
      if (state !== 'active') return;
      options.record({ trialId, attempt, kind: 'visibility', data: { hidden: true } });
      finish({ valid: false, reason: 'tab-hidden' });
    },

    /** Unmount or Stop: silent, never records a trialEnd. */
    dispose() {
      state = 'disposed';
      present = null;
    },
  };
}

export type TrackingController = ReturnType<typeof createTrackingController>;
