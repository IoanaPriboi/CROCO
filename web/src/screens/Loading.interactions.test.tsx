import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import { parseSession, serializeSession } from '../capture/io';
import { validateSession } from '../capture/validation';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-full.synthetic.json';
import { Loading } from './Loading';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, width: 600, height: 320 } as DOMRect);
  vi.stubGlobal('innerWidth', 1000); vi.stubGlobal('innerHeight', 800);
  class PointerShim extends MouseEvent {
    pointerType: string; pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerType = init.pointerType ?? 'mouse'; this.pointerId = init.pointerId ?? 1; }
  }
  vi.stubGlobal('PointerEvent', PointerShim);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function setup() {
  const { events, status: _status, ...meta } = fixture as Session;
  let now = 0;
  const recorder = createRecorder(meta, () => now);
  for (const { tMs, ...event } of events.filter(event => event.trialId !== 'loading')) { now = tMs; recorder.record(event); }
  now = 24100;
  const view = render(<StrictMode><Loading recorder={recorder} challengeSeed={1} onAdvance={vi.fn()} onFinish={vi.fn()} onEvent={vi.fn()} fits /></StrictMode>);
  return { ...view, recorder, at: (elapsed: number) => { now = 24100 + elapsed; }, events: () => recorder.snapshot('running').events.filter(e => e.trialId === 'loading') };
}
const pointer = (kind: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', target: Element, x = 250, y = 400, options = {}) =>
  fireEvent[kind](target, { pointerType: 'mouse', pointerId: 1, clientX: x, clientY: y, ...options });

it('records viewport movement and presses inside and outside the panel, then exports a valid session', () => {
  const test = setup(), panel = screen.getByLabelText('Loading challenge');
  pointer('pointerMove', document.body);
  test.at(10); pointer('pointerMove', document.body, 300, 410);
  test.at(34); pointer('pointerMove', panel, 500, 200);
  pointer('pointerDown', panel, 500, 200, { button: 0, buttons: 1 });
  pointer('pointerUp', panel, 500, 200, { button: 0, buttons: 0 });
  pointer('pointerDown', document.body, 20, 40, { button: 2, buttons: 2 });
  pointer('pointerUp', document.body, 20, 40, { button: 2, buttons: 0 });
  const moves = test.events().filter(e => e.kind === 'pointerMove');
  expect(moves).toHaveLength(2);
  expect(moves[0]).toMatchObject({ x: .25, y: .5, pointerType: 'mouse', data: { coordinateSpace: 'viewport', viewportWidth: 1000, viewportHeight: 800, region: 'page' } });
  expect(moves[1]).toMatchObject({ x: .5, y: .25, data: { region: 'panel' } });
  expect(test.events().filter(e => e.kind === 'pointerDown').map(e => e.data?.button)).toEqual([0, 2]);
  const close = screen.getByRole('button', { name: 'Close' });
  pointer('pointerDown', close); pointer('pointerUp', close); fireEvent.click(close);
  expect(test.events().filter(e => e.data?.region === 'close').map(e => e.kind)).toEqual(['pointerDown', 'pointerUp']);
  expect(test.events().slice(-3).map(e => e.kind)).toEqual(['pointerUp', 'loadingClose', 'trialEnd']);
  expect(parseSession(serializeSession(test.recorder.snapshot('complete'))).events).toEqual(test.recorder.snapshot('complete').events);
});

it('stops recording immediately after finish and removes document listeners on unmount', () => {
  const test = setup(); pointer('pointerDown', document.body);
  expect(test.events().filter(e => e.kind === 'pointerDown')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  const finished = test.events();
  pointer('pointerDown', document.body); test.at(100); pointer('pointerMove', document.body);
  expect(test.events()).toEqual(finished);
  test.unmount(); pointer('pointerUp', document.body); act(() => vi.advanceTimersByTime(15000));
  expect(test.events()).toEqual(finished);
});

it('preserves touch cancellation and new viewport dimensions without blocking the browser gesture', () => {
  const test = setup();
  vi.stubGlobal('innerWidth', 500); vi.stubGlobal('innerHeight', 400);
  const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', clientX: 250, clientY: 100 });
  fireEvent(document.body, event);
  pointer('pointerCancel', document.body, 250, 100, { pointerType: 'touch' });
  expect(event.defaultPrevented).toBe(false);
  expect(test.events().slice(-2)).toMatchObject([
    { kind: 'pointerDown', pointerType: 'touch', x: .5, y: .25, data: { viewportWidth: 500, viewportHeight: 400 } },
    { kind: 'pointerCancel', pointerType: 'touch' },
  ]);
});

it('does not record hidden-page movement or delayed pointer input past the loading deadline', () => {
  const test = setup(); pointer('pointerMove', document.body);
  expect(test.events().filter(e => e.kind === 'pointerMove')).toHaveLength(1);
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  test.at(100); pointer('pointerDown', document.body);
  hidden.mockReturnValue('visible'); test.at(12001); pointer('pointerDown', document.body);
  expect(test.events().filter(e => e.kind === 'pointerDown')).toHaveLength(0);
  expect(test.events().slice(-2).map(e => e.kind)).toEqual(['loadingTimeout', 'trialEnd']);
});

it('allows loading pointer data in the shared schema but keeps text pointer data invalid', () => {
  const session = structuredClone(fixture) as Session;
  const index = session.events.findIndex(e => e.kind === 'loadingClose');
  session.events.splice(index, 0, { trialId: 'loading', attempt: 1, kind: 'pointerDown', tMs: 24200, x: .25, y: .5, pointerType: 'mouse', data: { coordinateSpace: 'viewport', viewportWidth: 1000, viewportHeight: 800, region: 'panel', button: 0, buttons: 1 } });
  expect(() => validateSession(session)).not.toThrow();
  for (const data of [undefined, { coordinateSpace: 'panel', viewportWidth: 1000, viewportHeight: 800, region: 'panel' }, { coordinateSpace: 'viewport', viewportWidth: 0, viewportHeight: 800, region: 'panel' }]) {
    const invalidGeometry = structuredClone(session);
    invalidGeometry.events[index].data = data;
    expect(() => validateSession(invalidGeometry)).toThrow();
  }
  const invalid = structuredClone(session);
  invalid.events[index].trialId = 'text';
  expect(() => validateSession(invalid)).toThrow();
});
