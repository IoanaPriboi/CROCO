import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import { Loading } from './Loading';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 360 } as DOMRect);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
function setup() {
  const { events: _events, status: _status, ...meta } = fixture;
  const recorder = createRecorder({ ...meta, schemaVersion: 1, protocolId: 'full-v1', inputMode: 'mouse', gazeStatus: 'disabled' });
  const onAdvance = vi.fn();
  const onFinish = vi.fn();
  const view = render(<StrictMode><Loading recorder={recorder} challengeSeed={1} onAdvance={onAdvance} onFinish={onFinish} onEvent={vi.fn()} fits /></StrictMode>);
  return { ...view, recorder, onAdvance, onFinish, events: () => recorder.snapshot('running').events };
}
it('allows immediate close and emits exactly one start, close and end under StrictMode', () => {
  const test = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  act(() => vi.advanceTimersByTime(15000));
  expect(test.events().map(e => e.kind)).toEqual(['trialStart', 'loadingClose', 'trialEnd']);
  expect(test.onAdvance).toHaveBeenCalledTimes(1);
});
it('times out at twelve seconds and ignores a simultaneous close', () => {
  const test = setup();
  act(() => vi.advanceTimersByTime(11999));
  expect(test.onAdvance).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(test.events().map(e => e.kind)).toEqual(['trialStart', 'loadingTimeout', 'trialEnd']);
  expect(test.events()[1].data?.elapsedMs).toBe(12000);
  expect(test.onAdvance).toHaveBeenCalledTimes(1);
});
it('finishes after returning from a throttled hidden tab and reports actual elapsed time', () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  const test = setup();
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
  now.mockReturnValue(21000); hidden.mockReturnValue('visible');
  fireEvent(document, new Event('visibilitychange'));
  expect(test.events().filter(e => e.kind === 'loadingTimeout')[0].data?.elapsedMs).toBe(21000);
  expect(test.onAdvance).toHaveBeenCalledTimes(1);
});
it('cancels its timer and visibility listeners on unmount', () => {
  const test = setup(); test.unmount();
  act(() => vi.advanceTimersByTime(15000));
  fireEvent(document, new Event('visibilitychange'));
  expect(test.events().map(e => e.kind)).toEqual(['trialStart']);
  expect(test.onAdvance).not.toHaveBeenCalled();
});
it('Stop keeps an incomplete session and never advances when the timeout later fires', () => {
  const test = setup(); fireEvent.click(screen.getByRole('button', { name: 'Stop session' }));
  test.unmount(); act(() => vi.advanceTimersByTime(15000));
  expect(test.onFinish).toHaveBeenCalledTimes(1);
  expect(test.onFinish.mock.calls[0][0].status).toBe('incomplete');
  expect(test.events().map(e => e.kind)).toEqual(['trialStart', 'trialEnd']);
  expect(test.events()[1].data?.reason).toBe('session-stopped');
  expect(test.onAdvance).not.toHaveBeenCalled();
});
