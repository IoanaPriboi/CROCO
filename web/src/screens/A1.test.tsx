import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { exportSession, parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import App from '../App';

vi.mock('../capture/io', async importOriginal => ({
  ...await importOriginal<typeof import('../capture/io')>(), exportSession: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, width: 600, height: 360, right: 600, bottom: 360, toJSON() {},
  });
  class PointerShim extends MouseEvent {
    pointerId: number; pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse';
    }
  }
  vi.stubGlobal('PointerEvent', PointerShim);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function draw(x: number) {
  const canvas = screen.getByRole('img', { name: 'Drawing area' });
  fireEvent.pointerDown(canvas, { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 40, button: 0 });
  fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: 'mouse', clientX: x + 50, clientY: 120 });
  fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: 'mouse', clientX: x + 60, clientY: 140 });
}
function exported(): Session {
  return vi.mocked(exportSession).mock.calls.at(-1)![0];
}
function file(text: string) {
  const value = new File([text], 'session.json', { type: 'application/json' });
  Object.defineProperty(value, 'text', { value: () => Promise.resolve(text) });
  return value;
}

it('records two separate strokes, finishes once under StrictMode, and exports valid real session data', async () => {
  render(<StrictMode><App protocol="draw-v1" /></StrictMode>);
  await userEvent.click(screen.getByRole('button', { name: 'Start session' }));
  expect(screen.getByRole('heading', { name: 'Draw a tree.' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Start drawing' }));
  draw(50); draw(400);
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.getByRole('heading', { name: 'Your session' })).toBeVisible();
  expect(document.querySelectorAll('svg polyline')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Export session' }));
  const result = parseSession(serializeSession(exported()));
  expect(result.status).toBe('complete');
  expect(result.protocolId).toBe('draw-v1');
  expect(result.id).not.toMatch(/^synthetic-/);
  expect(result.events.filter(e => e.kind === 'trialStart')).toHaveLength(1);
  expect(result.events.filter(e => e.kind === 'trialEnd')).toHaveLength(1);
  expect(result.inputMode).toBe('mouse');
  expect(screen.getByText('mouse', { selector: 'dd' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'New session' }));
  await userEvent.click(screen.getByRole('button', { name: 'Stop session' }));
  await userEvent.click(screen.getByRole('button', { name: 'Export session' }));
  expect(exported().id).not.toBe(result.id);
  expect(exported().events).toEqual([]);
  expect(screen.getByText('No drawing input recorded', { selector: 'dd' })).toBeInTheDocument();
});

it('invalid import preserves the current result; a valid import retains data and declares provenance', async () => {
  render(<App protocol="draw-v1" />);
  await userEvent.upload(screen.getByLabelText('Import session file'), file(JSON.stringify(fixture)));
  expect(await screen.findByText('Imported session: provenance not verified.')).toBeVisible();
  expect(screen.getByText('Synthetic development fixture')).toBeVisible();
  await userEvent.upload(screen.getByLabelText('Import session file'), file('{broken'));
  expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON');
  expect(screen.getByRole('heading', { name: 'Your session' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Export session' }));
  expect(exported()).toEqual(fixture);
});

it('tab hidden leads to Retry; retry increments attempt and Stop produces one incomplete ending', async () => {
  render(<App protocol="draw-v1" />);
  await userEvent.click(screen.getByRole('button', { name: 'Start session' }));
  await userEvent.click(screen.getByRole('button', { name: 'Start drawing' }));
  draw(50);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await userEvent.click(screen.getByRole('button', { name: 'Start drawing' }));
  draw(150);
  await userEvent.click(screen.getByRole('button', { name: 'Stop session' }));
  await userEvent.click(screen.getByRole('button', { name: 'Export session' }));
  const result = parseSession(serializeSession(exported()));
  expect(result.status).toBe('incomplete');
  expect(result.events.filter(e => e.kind === 'trialStart').map(e => e.attempt)).toEqual([1, 2]);
  expect(result.events.filter(e => e.kind === 'trialEnd')).toHaveLength(2);
  expect(document.querySelectorAll('svg polyline')).toHaveLength(0);
});

it('ignores a file read that finishes after a new session starts', async () => {
  render(<App protocol="draw-v1" />);
  let resolve!: (value: string) => void;
  const delayed = new File(['pending'], 'session.json', { type: 'application/json' });
  Object.defineProperty(delayed, 'text', { value: () => new Promise<string>(r => { resolve = r; }) });
  await userEvent.upload(screen.getByLabelText('Import session file'), delayed);
  await userEvent.click(screen.getByRole('button', { name: 'Start session' }));
  await act(async () => resolve(JSON.stringify(fixture)));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Draw a tree.' })).toBeVisible());
});

it('Stop while a pointer is held exports an incomplete attempt without late events from unmount', async () => {
  render(<StrictMode><App protocol="draw-v1" /></StrictMode>);
  await userEvent.click(screen.getByRole('button', { name: 'Start session' }));
  await userEvent.click(screen.getByRole('button', { name: 'Start drawing' }));
  const canvas = screen.getByRole('img', { name: 'Drawing area' });
  fireEvent.pointerDown(canvas, { pointerId: 1, pointerType: 'mouse', clientX: 20, clientY: 20, button: 0 });
  fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: 'mouse', clientX: 40, clientY: 60 });
  await userEvent.click(screen.getByRole('button', { name: 'Stop session' }));
  fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: 'mouse', clientX: 70, clientY: 80 });
  await userEvent.click(screen.getByRole('button', { name: 'Export session' }));
  const result = parseSession(serializeSession(exported()));
  expect(result.status).toBe('incomplete');
  expect(result.events.filter(event => event.kind !== 'cursorSample').map(event => event.kind)).toEqual(['trialStart', 'pointerDown', 'pointerMove', 'trialEnd']);
  expect(result.events.at(-1)?.kind).toBe('trialEnd');
  expect(result.events.some(event => event.kind === 'cursorSample')).toBe(true);
});
