import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import { useCursorRecorder } from './useCursorRecorder';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it.each(['mouse', 'pen', 'touch'])('records the %s release once and only one touch-loss boundary', pointerType => {
  vi.useFakeTimers();
  const base = createRecorder(fixture as Session);
  const { result, unmount } = renderHook(() => useCursorRecorder(base));
  result.current.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  const dispatch = (type: string, buttons: number) => document.dispatchEvent(Object.assign(new Event(type), {
    isPrimary: true, clientX: 100, clientY: 100, pointerType, buttons,
  }));
  dispatch('pointerdown', 1);
  act(() => vi.advanceTimersByTime(10));
  const before = base.snapshot('running').events.length;
  dispatch('pointerup', 0);
  const released = base.snapshot('running').events.slice(before);
  expect(released.map(e => e.data?.source)).toEqual(pointerType === 'touch' ? ['observed', 'unknown'] : ['observed']);
  expect(released[0].data).toMatchObject({ pointerType, buttons: 0 });
  act(() => vi.advanceTimersByTime(50));
  expect(base.snapshot('running').events.at(-1)?.data?.source).toBe(pointerType === 'touch' ? 'unknown' : 'held');
  unmount();
});

it('marks a held cursor unknown when pinch zoom or visual viewport panning changes the view', () => {
  vi.useFakeTimers();
  const visual = new EventTarget(); vi.stubGlobal('visualViewport', visual);
  const base = createRecorder(fixture as Session);
  const { result, unmount } = renderHook(() => useCursorRecorder(base));
  result.current.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  const move = () => document.dispatchEvent(Object.assign(new Event('pointermove'), { isPrimary: true, clientX: 100, clientY: 100, pointerType: 'mouse', buttons: 0 }));
  move(); act(() => vi.advanceTimersByTime(50));
  expect(base.snapshot('running').events.at(-1)?.data?.known).toBe(true);
  visual.dispatchEvent(new Event('resize'));
  expect(base.snapshot('running').events.at(-1)?.data).toMatchObject({ known: false, reason: 'visual-viewport-changed' });
  move(); act(() => vi.advanceTimersByTime(50));
  visual.dispatchEvent(new Event('scroll'));
  expect(base.snapshot('running').events.at(-1)?.data?.known).toBe(false);
  unmount(); const n = base.snapshot('running').events.length;
  visual.dispatchEvent(new Event('resize')); act(() => vi.advanceTimersByTime(100));
  expect(base.snapshot('running').events).toHaveLength(n);
});
