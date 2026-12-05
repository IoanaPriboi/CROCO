import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import { Text } from './Text';
import { TEXT_CODE_ALPHABET, TEXT_CODE_LENGTH, textCodeFor } from './textCode';

afterEach(() => vi.restoreAllMocks());

it('derives the same six-character code from the same seed', () => {
  expect(textCodeFor(1539120583)).toBe(textCodeFor(1539120583));
  expect(textCodeFor(3)).toHaveLength(TEXT_CODE_LENGTH);
});

it('uses only the unambiguous alphabet across the seed range', () => {
  for (const seed of [0, 1, 2, 42, 2026, 123456789, 2147483647]) {
    for (const character of textCodeFor(seed)) expect(TEXT_CODE_ALPHABET).toContain(character);
  }
  expect(TEXT_CODE_ALPHABET).not.toMatch(/[0O1IL2Z5S8B]/);
});

it('gives different sessions different codes', () => {
  const codes = new Set(Array.from({ length: 200 }, (_, seed) => textCodeFor(seed * 7919 + 13)));
  expect(codes.size).toBeGreaterThan(195);
});

it('shows the seeded code and records the new presentation without storing the code', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 360 } as DOMRect);
  const { events: _events, status: _status, ...meta } = fixture;
  const recorder = createRecorder({ ...meta, schemaVersion: 1, protocolId: 'full-v2', inputMode: 'mouse', gazeStatus: 'disabled' });
  render(<StrictMode><Text recorder={recorder} challengeSeed={42} onAdvance={vi.fn()} onFinish={vi.fn()} onEvent={vi.fn()} fits /></StrictMode>);
  const code = textCodeFor(42);
  const challenge = screen.getByLabelText(`Text to copy: ${code}`);
  expect(challenge.textContent).toBe(code);
  const sizes = () => Array.from(challenge.children, letter => getComputedStyle(letter).fontSize);
  const initialSizes = sizes();
  expect([...initialSizes].sort()).toEqual(['6px', '6px', '7px', '7px', '8px', '8px']);
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'editing' } });
  expect(sizes()).toEqual(initialSizes);
  const start = recorder.snapshot('running').events.find(e => e.kind === 'trialStart');
  expect(start?.data).toMatchObject({ presentation: 'static-distorted-v5-6to8px-seeded',
    textCharacterFontSizesCssPx: initialSizes.map(size => Number.parseFloat(size)).join(',') });
  expect(JSON.stringify(recorder.snapshot('running'))).not.toContain(code);
});
