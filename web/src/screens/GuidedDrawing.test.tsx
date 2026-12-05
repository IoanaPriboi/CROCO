import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import { parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import { Tree } from './Tree';
import { stopSession } from './session';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 600, height: 360, right: 600, bottom: 360, toJSON() {} });
  class PointerShim extends MouseEvent {
    pointerId = 1; pointerType = 'mouse';
  }
  vi.stubGlobal('PointerEvent', PointerShim);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
function setup(trialId: 'tree1' | 'tree2' = 'tree1') {
  let time = 0;
  const recorder = createRecorder({ ...fixture, protocolId: 'full-v2' } as Session, () => time);
  const advance = vi.fn();
  const view = render(<StrictMode><Tree recorder={recorder} trialId={trialId} guided challengeSeed={1}
    onAdvance={advance} onFinish={vi.fn()} onEvent={vi.fn()} fits /></StrictMode>);
  const tick = (ms: number) => act(() => { time += ms; vi.advanceTimersByTime(ms); });
  const point = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', x = 50) => fireEvent[type](screen.getByRole('img', { name: 'Drawing area' }), { clientX: x, clientY: 100, button: 0 });
  return { ...view, recorder, advance, tick, point, events: () => recorder.snapshot('running').events };
}

it.each(['tree1', 'tree2'] as const)('starts %s only on Start drawing and keeps an active stroke after the guide expires', trial => {
  const s = setup(trial);
  expect(screen.getByRole('heading', { name: 'Draw one simple tree.' })).toBeVisible();
  s.tick(35000);
  expect(s.events()).toHaveLength(0);
  expect(screen.queryByText("Finish when you're ready.")).toBeNull();
  click('Start drawing'); s.point('pointerDown'); s.tick(29000);
  expect(screen.getByRole('timer')).toHaveTextContent('0:01');
  expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'off');
  s.tick(1000);
  expect(screen.getByText("Finish when you're ready.")).toBeVisible();
  expect(s.advance).not.toHaveBeenCalled();
  expect(s.events().some(e => e.kind === 'pointerCancel' || e.kind === 'trialEnd')).toBe(false);
  s.point('pointerMove', 130); s.tick(15000); s.point('pointerUp', 150); click('Done');
  expect(s.advance).toHaveBeenCalledTimes(1);
  const reminder = s.events().filter(e => e.kind === 'drawingReminder');
  expect(reminder).toHaveLength(1);
  expect(reminder[0].data?.elapsedMs).toBe(30000);
  expect(s.events().at(-1)?.data).toEqual({ valid: true, reason: null });
  s.tick(35000); expect(s.events().filter(e => e.kind === 'drawingReminder')).toHaveLength(1);
});

it('allows early Done, exports presentation metadata, and does not invent a reminder', () => {
  const s = setup(); click('Start drawing'); s.point('pointerDown'); s.tick(500); s.point('pointerUp', 150); click('Done');
  s.tick(40000);
  const session = parseSession(serializeSession(s.recorder.snapshot('incomplete')));
  expect(session.events[0].data).toMatchObject({ drawingPresentation: 'single-tree-soft-30s-v1', guideTargetMs: 30000 });
  expect(session.events.some(e => e.kind === 'drawingReminder')).toBe(false);
  expect(s.advance).toHaveBeenCalledTimes(1);
});

it('resets the guide on Retry and cleans up on Stop/unmount', () => {
  const s = setup(); click('Start drawing'); s.tick(20000);
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange')); s.tick(20000);
  expect(s.events().some(e => e.kind === 'drawingReminder')).toBe(false);
  visibility.mockReturnValue('visible'); click('Retry'); click('Start drawing'); s.tick(29000);
  expect(screen.queryByText("Finish when you're ready.")).toBeNull();
  s.tick(1000);
  expect(s.events().filter(e => e.kind === 'drawingReminder').map(e => e.attempt)).toEqual([2]);
  const stopped = stopSession(s.recorder); s.unmount(); const n = s.events().length; s.tick(35000);
  expect(s.events()).toHaveLength(n);
  expect(parseSession(serializeSession(stopped)).status).toBe('incomplete');
});

it('rejects duplicate, premature and inconsistent reminders on import', () => {
  const s = setup(); click('Start drawing'); s.tick(30000);
  const stopped = stopSession(s.recorder); s.unmount();
  const roundTrip = parseSession(serializeSession(stopped));
  const index = roundTrip.events.findIndex(e => e.kind === 'drawingReminder');
  const duplicate = structuredClone(roundTrip); duplicate.events.splice(index, 0, duplicate.events[index]);
  expect(() => serializeSession(duplicate)).toThrow(/reminder/);
  const early = structuredClone(roundTrip); early.events[index].tMs -= 1;
  expect(() => serializeSession(early)).toThrow(/reminder/);
  const future = structuredClone(roundTrip); future.events[index].data!.elapsedMs = 30001;
  expect(() => serializeSession(future)).toThrow(/reminder/);
  const old = structuredClone(roundTrip); old.protocolId = 'full-v1';
  expect(() => serializeSession(old)).toThrow();
});
