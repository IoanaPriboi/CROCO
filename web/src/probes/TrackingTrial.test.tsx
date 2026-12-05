import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../contracts';
import { createRecorder } from '../capture/recorder';
import { validateSession } from '../capture/validation';
import { DrawingCanvas } from './DrawingCanvas';
import { TrackingTrial } from './TrackingTrial';

beforeAll(() => {
  if (typeof window.PointerEvent === 'undefined') {
    class PointerEventShim extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? 'mouse';
      }
    }
    window.PointerEvent = PointerEventShim as unknown as typeof PointerEvent;
  }
});

let now = 0;
let frames: FrameRequestCallback[] = [];
let size = { width: 600, height: 360 };
const observers: ResizeObserverCallback[] = [];

beforeEach(() => {
  now = 0;
  frames = [];
  size = { width: 600, height: 360 };
  observers.length = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames[id - 1] = () => {};
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, top: 0, x: 0, y: 0, right: size.width, bottom: size.height, ...size, toJSON() {} }) as DOMRect,
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        observers.push(cb);
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Advances the fake clock and runs the pending animation frames. */
function tick(ms: number) {
  now += ms;
  const pending = frames;
  frames = [];
  act(() => pending.forEach((cb) => cb(now)));
}

const meta: Omit<Session, 'events' | 'status'> = {
  schemaVersion: 1,
  id: 'test-tracking',
  createdAt: '2026-12-05T12:00:00Z',
  protocolId: 'mvp-v1',
  challengeSeed: 8,
  inputMode: 'keyboard',
  viewport: { width: 1280, height: 800, dpr: 1 },
  gazeStatus: 'disabled',
};

function setup(attempt = 1) {
  const recorder = createRecorder(meta);
  // tree1 must precede tracking in mvp-v1 for the session to validate.
  recorder.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  recorder.record({ trialId: 'tree1', attempt: 1, kind: 'trialEnd', data: { valid: true, reason: null } });
  const onComplete = vi.fn();
  const ui = <TrackingTrial trialId="tracking" attempt={attempt} challengeSeed={8} record={recorder.record} onComplete={onComplete} />;
  const result = render(<StrictMode>{ui}</StrictMode>);
  const tracking = () => recorder.snapshot('running').events.filter((e) => e.trialId === 'tracking');
  return { ...result, recorder, onComplete, tracking, ui };
}

const start = () => fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));

describe('TrackingTrial', () => {
  it('does not start on mount and hides the dot', () => {
    const { tracking } = setup();
    tick(100);
    expect(tracking()).toEqual([]);
    expect(screen.getByTestId('tracking-dot').hidden).toBe(true);
  });

  it('runs 20 s with rendered samples, jumps, hover and a valid end', () => {
    const { tracking, onComplete, recorder } = setup();
    start();
    expect(screen.getByTestId('tracking-dot').hidden).toBe(false);
    const surface = screen.getByTestId('tracking-surface');
    for (let i = 0; i < 200; i += 1) {
      if (i === 50) fireEvent.pointerMove(surface, { pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 180 });
      tick(100);
    }
    const ev = tracking();
    expect(ev.filter((e) => e.kind === 'targetSample')).toHaveLength(200);
    expect(ev.filter((e) => e.kind === 'targetJump').map((e) => e.data?.jumpIndex)).toEqual([1, 2]);
    expect(ev.find((e) => e.kind === 'pointerMove')).toMatchObject({ x: 0.5, y: 0.5, pointerType: 'mouse' });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: true, reason: null });
    expect(frames).toHaveLength(0);
    const dot = screen.getByTestId('tracking-dot');
    expect(dot.hidden).toBe(true);
    const session = recorder.snapshot('running');
    expect(() => validateSession(session)).not.toThrow();
  });

  it('measures the same borderless area as DrawingCanvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const recorder = createRecorder(meta);
    render(<DrawingCanvas trialId="tree1" attempt={1} challengeSeed={8} record={recorder.record} onComplete={() => {}} />);
    const { tracking } = setup();
    const canvas = screen.getByTestId('drawing-surface');
    const area = screen.getByTestId('tracking-surface');
    // Both measured elements sit directly inside the bordered frame.
    expect(canvas.parentElement?.className).toBe('croco-probe__surface');
    expect(area.parentElement?.className).toBe('croco-probe__surface');
    const measured = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    measured.mockClear();
    start();
    expect(measured.mock.contexts[0]).toBe(area);
    expect(tracking()[0].data).toEqual({ width: 600, height: 360 });
  });

  it('a frame stall ends the attempt invalidly', () => {
    const { tracking, onComplete } = setup();
    start();
    tick(16);
    tick(300);
    expect(tracking().map((e) => e.kind)).toEqual(['trialStart', 'targetSample', 'trialEnd']);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'frame-stall' });
  });

  it('resize and hidden tab end the attempt invalidly', () => {
    const { tracking, onComplete } = setup();
    start();
    tick(16);
    size = { width: 400, height: 240 };
    act(() => observers.forEach((cb) => cb([], {} as ResizeObserver)));
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'surface-resized' });
    tick(16);
    expect(tracking().filter((e) => e.kind === 'targetSample')).toHaveLength(1);
  });

  it('pointerleave clears the pointer', () => {
    const { tracking } = setup();
    start();
    const surface = screen.getByTestId('tracking-surface');
    fireEvent.pointerMove(surface, { pointerId: 1, pointerType: 'mouse', clientX: 60, clientY: 36 });
    fireEvent.pointerLeave(surface, { pointerId: 1, pointerType: 'mouse' });
    expect(tracking().map((e) => e.kind)).toEqual(['trialStart', 'pointerMove', 'pointerCancel']);
    expect(tracking()[2].data).toEqual({ reason: 'pointer-left' });
  });

  it('unmount cancels the animation without a trialEnd; a retry is a distinct attempt', () => {
    const { tracking, onComplete, unmount, recorder } = setup();
    start();
    tick(16);
    unmount();
    tick(16);
    expect(tracking().map((e) => e.kind)).toEqual(['trialStart', 'targetSample']);
    expect(onComplete).not.toHaveBeenCalled();
    // A closes the open attempt (Stop/Retry) and mounts attempt 2.
    recorder.record({ trialId: 'tracking', attempt: 1, kind: 'trialEnd', data: { valid: false, reason: 'session-stopped' } });
    const onComplete2 = vi.fn();
    render(<TrackingTrial trialId="tracking" attempt={2} challengeSeed={8} record={recorder.record} onComplete={onComplete2} />);
    start();
    tick(16);
    const attempts = recorder.snapshot('running').events.filter((e) => e.trialId === 'tracking').map((e) => e.attempt);
    expect(attempts).toEqual([1, 1, 1, 2, 2]);
    expect(() => validateSession(recorder.snapshot('running'))).not.toThrow();
  });
});
