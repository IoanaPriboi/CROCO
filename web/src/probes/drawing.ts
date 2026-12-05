import type { RecordEvent, TrialOutcome } from '../contracts';
import { asPointerType, normalizePoint, type Point, type Rect } from './geometry';

export type DrawingPointer = {
  pointerId: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  button?: number;
};

export type DrawnStroke = { strokeId: number; points: Point[] };

export type DrawingState = 'idle' | 'active' | 'ended' | 'disposed';

export type DrawingControllerOptions = {
  trialId: 'tree1' | 'tree2';
  attempt: number;
  record: RecordEvent;
  onComplete: (outcome: TrialOutcome) => void;
  onChange?: () => void;
};

/**
 * Framework-free lifecycle of one drawing attempt. DrawingCanvas feeds DOM events
 * into it; tests drive it directly. Guarantees: trialStart only via start(),
 * one active pointer, a new strokeId per stroke, exactly one trialEnd recorded
 * before onComplete, and no events after the end or after dispose().
 */
export function createDrawingController(options: DrawingControllerOptions) {
  const { trialId, attempt } = options;
  let state: DrawingState = 'idle';
  let surface: { width: number; height: number } | null = null;
  let active: { pointerId: number; pointerType: 'mouse' | 'touch' | 'pen'; strokeId: number; last: Point } | null = null;
  let lastStrokeId = 0;
  let hasSegment = false;
  const strokes: DrawnStroke[] = [];

  const changed = () => options.onChange?.();

  const finish = (outcome: TrialOutcome) => {
    if (state !== 'active') return;
    state = 'ended';
    active = null;
    options.record({ trialId, attempt, kind: 'trialEnd', data: { valid: outcome.valid, reason: outcome.reason } });
    changed();
    options.onComplete(outcome);
  };

  const closeActiveStroke = (reason: string) => {
    if (!active) return;
    options.record({
      trialId,
      attempt,
      kind: 'pointerCancel',
      pointerType: active.pointerType,
      strokeId: active.strokeId,
      data: { reason },
    });
    active = null;
  };

  const canFinish = () => state === 'active' && hasSegment && active === null;

  const addPoint = (point: Point, kind: 'pointerMove' | 'pointerUp') => {
    if (!active) return;
    if (point.x !== active.last.x || point.y !== active.last.y) hasSegment = true;
    active.last = point;
    strokes[strokes.length - 1].points.push(point);
    options.record({ trialId, attempt, kind, ...point, pointerType: active.pointerType, strokeId: active.strokeId });
    changed();
  };

  return {
    get state() {
      return state;
    },
    get surface() {
      return surface;
    },
    get strokes(): readonly DrawnStroke[] {
      return strokes;
    },
    get activePointerId() {
      return active?.pointerId ?? null;
    },
    get canFinish() {
      return canFinish();
    },

    /** Called from the Start drawing click with the actual surface box. */
    start(size: { width: number; height: number }): boolean {
      if (state !== 'idle' || !(size.width > 0) || !(size.height > 0)) return false;
      state = 'active';
      surface = { width: size.width, height: size.height };
      options.record({ trialId, attempt, kind: 'trialStart', data: { width: size.width, height: size.height } });
      changed();
      return true;
    },

    pointerDown(p: DrawingPointer, rect: Rect): boolean {
      if (state !== 'active' || active) return false;
      if (p.pointerType === 'mouse' && p.button !== undefined && p.button !== 0) return false;
      const point = normalizePoint(p.clientX, p.clientY, rect);
      const pointerType = asPointerType(p.pointerType);
      lastStrokeId += 1;
      active = { pointerId: p.pointerId, pointerType, strokeId: lastStrokeId, last: point };
      strokes.push({ strokeId: lastStrokeId, points: [point] });
      options.record({ trialId, attempt, kind: 'pointerDown', ...point, pointerType, strokeId: lastStrokeId });
      changed();
      return true;
    },

    pointerMove(p: DrawingPointer, rect: Rect): boolean {
      // Hover without an active stroke is not recorded.
      if (state !== 'active' || !active || p.pointerId !== active.pointerId) return false;
      const point = normalizePoint(p.clientX, p.clientY, rect);
      addPoint(point, 'pointerMove');
      return true;
    },

    pointerUp(p: DrawingPointer, rect: Rect): boolean {
      if (state !== 'active' || !active || p.pointerId !== active.pointerId) return false;
      const point = normalizePoint(p.clientX, p.clientY, rect);
      addPoint(point, 'pointerUp');
      active = null;
      changed();
      return true;
    },

    pointerCancel(p: { pointerId: number }, reason = 'pointer-cancelled'): boolean {
      if (state !== 'active' || !active || p.pointerId !== active.pointerId) return false;
      closeActiveStroke(reason);
      changed();
      return true;
    },

    done(): boolean {
      if (!canFinish()) return false;
      finish({ valid: true, reason: null });
      return true;
    },

    /** Surface size changed during the attempt. */
    resized(size: { width: number; height: number }) {
      if (state !== 'active') return;
      options.record({ trialId, attempt, kind: 'resize', data: { width: size.width, height: size.height } });
      closeActiveStroke('trial-ended');
      finish({ valid: false, reason: 'surface-resized' });
    },

    /** Tab became hidden during the attempt. */
    hidden() {
      if (state !== 'active') return;
      options.record({ trialId, attempt, kind: 'visibility', data: { hidden: true } });
      closeActiveStroke('trial-ended');
      finish({ valid: false, reason: 'tab-hidden' });
    },

    /** Unmount or Stop: silent, never records a trialEnd (A owns Stop). */
    dispose() {
      state = 'disposed';
      active = null;
    },
  };
}

export type DrawingController = ReturnType<typeof createDrawingController>;
