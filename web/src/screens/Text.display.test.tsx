import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRecorder } from '../capture/recorder';
import { parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-full.synthetic.json';
import { Text } from './Text';

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 360 } as DOMRect);
  vi.stubGlobal('innerWidth', 1000); vi.stubGlobal('innerHeight', 800); vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('visualViewport', undefined);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function setup() {
  const { events, status: _status, ...meta } = fixture as Session;
  let time = 0;
  const recorder = createRecorder(meta, () => time);
  for (const { tMs, ...event } of events.filter(e => !['text', 'loading'].includes(e.trialId))) { time = tMs; recorder.record(event); }
  time += 100;
  const onAdvance = vi.fn();
  const view = render(<StrictMode><Text recorder={recorder} challengeSeed={1} onAdvance={onAdvance} onFinish={vi.fn()} onEvent={vi.fn()} fits /></StrictMode>);
  return { ...view, recorder, onAdvance, tick: () => { time += 100; }, events: () => recorder.snapshot('running').events.filter(e => e.trialId === 'text') };
}
it('marks the new presentation and records missing visual-viewport data as null', () => {
  const test = setup();
  expect(test.events()).toHaveLength(1);
  expect(test.events()[0].data).toMatchObject({ presentation: 'static-distorted-v5-6to8px-seeded', displayCapture: 'text-viewport-v1',
    viewportWidth: 1000, viewportHeight: 800, pixelRatio: 1, visualScale: null });
});
it('records desktop display changes even when the panel has the same size, with no claimed zoom verdict', () => {
  const test = setup(); test.tick();
  vi.stubGlobal('innerWidth', 500); vi.stubGlobal('devicePixelRatio', 2);
  fireEvent(window, new Event('resize')); fireEvent(window, new Event('resize'));
  const changes = test.events().filter(e => e.kind === 'resize');
  expect(changes).toHaveLength(1);
  expect(changes[0].data).toMatchObject({ width: 600, height: 360, viewportWidth: 500, pixelRatio: 2, displayTrigger: 'window-resize' });
  expect(changes[0].tMs).toBeGreaterThan(test.events()[0].tMs);
  expect(changes[0].data).not.toHaveProperty('isHuman');
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'CROCO8' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(test.onAdvance).toHaveBeenCalledOnce();
  const result = test.recorder.snapshot('incomplete');
  expect(parseSession(serializeSession(result))).toEqual(result);
  const n = test.events().length;
  vi.stubGlobal('innerWidth', 400); fireEvent(window, new Event('resize'));
  expect(test.events()).toHaveLength(n);
});
it('observes pinch scale and panning separately and detaches listeners on unmount', () => {
  const viewport = Object.assign(new EventTarget(), { width: 1000, height: 800, scale: 1, offsetLeft: 0, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  const test = setup(); test.tick();
  viewport.scale = 2; viewport.width = 500; viewport.height = 400;
  viewport.dispatchEvent(new Event('resize'));
  expect(test.events().at(-1)?.data).toMatchObject({ visualScale: 2, visualWidth: 500, pixelRatio: 1, displayTrigger: 'visual-resize' });
  viewport.offsetLeft = 30; viewport.dispatchEvent(new Event('scroll'));
  expect(test.events().at(-1)?.data).toMatchObject({ visualOffsetX: 30, displayTrigger: 'visual-scroll' });
  test.unmount(); const n = test.events().length;
  viewport.scale = 3; viewport.dispatchEvent(new Event('resize')); fireEvent(window, new Event('resize'));
  expect(test.events()).toHaveLength(n);
});

it('rearms resolution observation after DPR changes and cleans it up', () => {
  const queries: (EventTarget & { media: string })[] = [];
  vi.stubGlobal('matchMedia', vi.fn((media: string) => {
    const query = Object.assign(new EventTarget(), { media }); queries.push(query); return query;
  }));
  const test = setup();
  const before = queries.at(-1)!;
  vi.stubGlobal('devicePixelRatio', 2); before.dispatchEvent(new Event('change'));
  expect(test.events().at(-1)?.data).toMatchObject({ pixelRatio: 2, displayTrigger: 'resolution-change' });
  expect(queries.at(-1)?.media).toBe('(resolution: 2dppx)');
  const n = test.events().length;
  vi.stubGlobal('devicePixelRatio', 3); before.dispatchEvent(new Event('change'));
  expect(test.events()).toHaveLength(n);
  const current = queries.at(-1)!; test.unmount(); current.dispatchEvent(new Event('change'));
  expect(test.events()).toHaveLength(n);
});
