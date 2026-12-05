import type { Recorder, Surface, TrialEvent } from '../contracts';

export const CURSOR_SAMPLE_MS = 50;
type Observation = { clientX: number; clientY: number; pointerType: string; buttons: number; isPrimary: boolean };
type Position = { x: number; y: number; pointerType: string; buttons: number; observedAtMs: number };

/** A separate viewport channel. Never supplies drawing points or classifier input mode. */
export function createCursorCapture(base: Recorder, viewport: () => Surface) {
  let active: Pick<TrialEvent, 'trialId' | 'attempt'> | null = null;
  let position: Position | null = null;
  let reason = 'not-observed';
  let fresh = false;
  function sample() {
    if (!active) return;
    const { width, height } = viewport();
    if (!(width > 0 && height > 0)) return;
    const data = { coordinateSpace: 'viewport', viewportWidth: width, viewportHeight: height };
    base.record({ ...active, kind: 'cursorSample', ...(position ? { x: position.x, y: position.y } : {}),
      data: position ? { ...data, known: true, source: fresh ? 'observed' : 'held',
        observedAtMs: position.observedAtMs, pointerType: position.pointerType, buttons: position.buttons }
        : { ...data, known: false, source: 'unknown', reason },
    });
    fresh = false;
  }
  function invalidate(why: string) {
    position = null; fresh = false; reason = why; sample();
  }
  function observe(event: Observation) {
    if (!active || !event.isPrimary) return;
    const { width, height } = viewport();
    const { clientX: x, clientY: y, pointerType, buttons } = event;
    if (!['mouse', 'touch', 'pen'].includes(pointerType) || !Number.isFinite(x) || !Number.isFinite(y)
      || !(width > 0 && height > 0) || x < 0 || y < 0 || x >= width || y >= height) {
      invalidate('outside-viewport'); return;
    }
    position = { x: x / width, y: y / height, pointerType, buttons, observedAtMs: base.nowMs() };
    fresh = true;
  }
  function release(event: Observation) {
    if (!event.isPrimary) return;
    observe(event);
    sample();
    if (event.pointerType === 'touch') invalidate('touch-released');
  }
  const recorder: Recorder = { ...base, record(event) {
    if (event.kind === 'trialStart') {
      base.record({ ...event, data: { ...event.data, cursorCapture: 'viewport-sampled-v1', cursorSampleMs: CURSOR_SAMPLE_MS } });
      active = { trialId: event.trialId, attempt: event.attempt };
      position = null; fresh = false; reason = 'not-observed'; sample();
    } else if (event.kind === 'trialEnd') {
      sample(); active = null; position = null; base.record(event);
    } else base.record(event);
  } };
  return { recorder, sample, observe, release, invalidate };
}
