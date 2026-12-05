import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session, TrialEvent } from '../contracts';
import { createRecorder } from '../capture/recorder';
import { validateSession } from '../capture/validation';
import { DrawingCanvas } from './DrawingCanvas';

// jsdom has no PointerEvent or ResizeObserver and no layout; provide minimal stand-ins.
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

let size = { width: 600, height: 360 };
const observers: { cb: ResizeObserverCallback }[] = [];

beforeEach(() => {
  size = { width: 600, height: 360 };
  observers.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, top: 0, x: 0, y: 0, right: size.width, bottom: size.height, ...size, toJSON() {} }) as DOMRect,
  );
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
  HTMLCanvasElement.prototype.releasePointerCapture = vi.fn();
  HTMLCanvasElement.prototype.hasPointerCapture = vi.fn(() => true);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        observers.push({ cb });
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

const meta: Omit<Session, 'events' | 'status'> = {
  schemaVersion: 1,
  id: 'test-canvas',
  createdAt: '2026-12-05T12:00:00Z',
  protocolId: 'draw-v1',
  challengeSeed: 3,
  inputMode: 'keyboard',
  viewport: { width: 1280, height: 800, dpr: 1 },
  gazeStatus: 'disabled',
};

function renderCanvas(strict = false) {
  let t = 0;
  const recorder = createRecorder(meta, () => (t += 10));
  const onComplete = vi.fn();
  const ui = <DrawingCanvas trialId="tree1" attempt={1} challengeSeed={3} record={recorder.record} onComplete={onComplete} />;
  const result = render(strict ? <StrictMode>{ui}</StrictMode> : ui);
  const surface = screen.getByTestId('drawing-surface');
  const events = () => recorder.snapshot('running').events;
  const kinds = () => events().map((e: TrialEvent) => e.kind);
  const stroke = (points: [number, number][], pointerId = 1) => {
    const [first, ...rest] = points;
    fireEvent.pointerDown(surface, { pointerId, pointerType: 'mouse', button: 0, clientX: first[0], clientY: first[1] });
    for (const [x, y] of rest) fireEvent.pointerMove(surface, { pointerId, pointerType: 'mouse', clientX: x, clientY: y });
    const [lx, ly] = points[points.length - 1];
    fireEvent.pointerUp(surface, { pointerId, pointerType: 'mouse', button: 0, clientX: lx, clientY: ly });
  };
  return { ...result, recorder, onComplete, surface, events, kinds, stroke };
}

const startButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Start drawing' });
const doneButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Done' });

describe('DrawingCanvas', () => {
  it('does not start on mount, even in StrictMode', () => {
    const { kinds } = renderCanvas(true);
    expect(kinds()).toEqual([]);
    expect(doneButton().disabled).toBe(true);
  });

  it('records a full valid drawing that passes session validation', () => {
    const { kinds, events, stroke, onComplete, recorder } = renderCanvas(true);
    fireEvent.click(startButton());
    expect(startButton().disabled).toBe(true);
    fireEvent.pointerMove(screen.getByTestId('drawing-surface'), { pointerId: 1, clientX: 5, clientY: 5 });
    stroke([[60, 36], [120, 72], [180, 72]]);
    stroke([[300, 180], [360, 180]]);
    expect(doneButton().disabled).toBe(false);
    fireEvent.click(doneButton());
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: true, reason: null });
    expect(kinds()).toEqual([
      'trialStart', 'pointerDown', 'pointerMove', 'pointerMove', 'pointerUp',
      'pointerDown', 'pointerMove', 'pointerUp', 'trialEnd',
    ]);
    expect(events()[0].data).toEqual({ width: 600, height: 360 });
    expect(events()[1]).toMatchObject({ x: 0.1, y: 0.1, strokeId: 1, pointerType: 'mouse' });
    expect(events()[5]).toMatchObject({ x: 0.5, y: 0.5, strokeId: 2 });
    const session = recorder.snapshot('complete');
    expect(session.inputMode).toBe('mouse');
    expect(() => validateSession(session)).not.toThrow();
    expect(doneButton().disabled).toBe(true);
  });

  it('keeps Done disabled for an empty drawing or a single tap', () => {
    const { stroke } = renderCanvas();
    fireEvent.click(startButton());
    expect(doneButton().disabled).toBe(true);
    stroke([[60, 36]]);
    expect(doneButton().disabled).toBe(true);
  });

  it('pointercancel ends the stroke and the next stroke is separate', () => {
    const { surface, events, stroke } = renderCanvas();
    fireEvent.click(startButton());
    fireEvent.pointerDown(surface, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, pointerType: 'mouse', clientX: 20, clientY: 10 });
    fireEvent.pointerCancel(surface, { pointerId: 1, pointerType: 'mouse' });
    stroke([[100, 100], [200, 100]]);
    const ev = events();
    expect(ev[3]).toMatchObject({ kind: 'pointerCancel', strokeId: 1, data: { reason: 'pointer-cancelled' } });
    expect(ev[4]).toMatchObject({ kind: 'pointerDown', strokeId: 2 });
  });

  it('a resize during the attempt ends it invalidly once', () => {
    const { kinds, onComplete, recorder } = renderCanvas();
    fireEvent.click(startButton());
    size = { width: 500, height: 300 };
    act(() => observers.forEach((o) => o.cb([], {} as ResizeObserver)));
    act(() => observers.forEach((o) => o.cb([], {} as ResizeObserver)));
    expect(kinds()).toEqual(['trialStart', 'resize', 'trialEnd']);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'surface-resized' });
    expect(() => validateSession(recorder.snapshot('incomplete'))).not.toThrow();
  });

  it('a hidden tab ends the attempt invalidly', () => {
    const { kinds, onComplete } = renderCanvas();
    fireEvent.click(startButton());
    const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    if (desc) delete (document as unknown as Record<string, unknown>).visibilityState;
    expect(kinds()).toEqual(['trialStart', 'visibility', 'trialEnd']);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({ valid: false, reason: 'tab-hidden' });
  });

  it('unmount stops listening, releases capture and never emits trialEnd', () => {
    const { surface, kinds, onComplete, unmount } = renderCanvas();
    fireEvent.click(startButton());
    fireEvent.pointerDown(surface, { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
    unmount();
    expect(HTMLCanvasElement.prototype.releasePointerCapture).toHaveBeenCalledWith(7);
    document.dispatchEvent(new Event('visibilitychange'));
    observers.forEach((o) => o.cb([], {} as ResizeObserver));
    expect(kinds()).toEqual(['trialStart', 'pointerDown']);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
