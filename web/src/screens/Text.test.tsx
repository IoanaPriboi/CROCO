import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import { Text } from './Text';

afterEach(() => vi.restoreAllMocks());
it('accepts a pasted non-matching attempt and exports metadata without the typed characters', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 360 } as DOMRect);
  const { events: _events, status: _status, ...meta } = fixture;
  const recorder = createRecorder({ ...meta, schemaVersion: 1, protocolId: 'full-v1', inputMode: 'mouse', gazeStatus: 'disabled' });
  const onAdvance = vi.fn();
  render(<StrictMode><Text recorder={recorder} challengeSeed={1} onAdvance={onAdvance} onFinish={vi.fn()} onEvent={vi.fn()} fits /></StrictMode>);
  const input = screen.getByRole('textbox', { name: 'Your answer' });
  fireEvent.input(input, { target: { value: '   ' }, inputType: 'insertText' });
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  fireEvent.input(input, { target: { value: 'my private answer' }, inputType: 'insertFromPaste' });
  fireEvent.input(input, { target: { value: 'wrong' }, inputType: 'deleteContentBackward' });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  const events = recorder.snapshot('running').events;
  expect(events.filter(e => e.kind === 'trialStart')).toHaveLength(1);
  expect(events.filter(e => e.kind === 'textEdit').map(e => e.data)).toEqual([
    { inputType: 'insertText', length: 3, isDeletion: false },
    { inputType: 'insertFromPaste', length: 17, isDeletion: false },
    { inputType: 'deleteContentBackward', length: 5, isDeletion: true },
  ]);
  expect(events.at(-2)?.data).toEqual({ length: 5 });
  expect(events.at(-1)?.data).toEqual({ valid: true, reason: null });
  expect(JSON.stringify(events)).not.toMatch(/my private answer|wrong/);
  expect(onAdvance).toHaveBeenCalledTimes(1);
});
