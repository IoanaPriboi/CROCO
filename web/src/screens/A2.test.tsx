import { StrictMode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { exportSession, parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import App from '../App';

vi.mock('../capture/io', async importOriginal => ({
  ...await importOriginal<typeof import('../capture/io')>(), exportSession: vi.fn(),
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 600, height: 360, right: 600, bottom: 360, toJSON() {} });
  class PointerShim extends MouseEvent {
    pointerId: number; pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse'; }
  }
  vi.stubGlobal('PointerEvent', PointerShim);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
function tree(x: number) {
  click('Start drawing');
  const canvas = screen.getByRole('img', { name: 'Drawing area' });
  fireEvent.pointerDown(canvas, { pointerType: 'mouse', pointerId: 1, clientX: x, clientY: 40, button: 0 });
  act(() => vi.advanceTimersByTime(48));
  fireEvent.pointerMove(canvas, { pointerType: 'mouse', pointerId: 1, clientX: x + 80, clientY: 120 });
  fireEvent.pointerUp(canvas, { pointerType: 'mouse', pointerId: 1, clientX: x + 100, clientY: 180 });
  click('Done');
}
function rafClock() {
  vi.useFakeTimers();
  const pending = new Set<ReturnType<typeof setTimeout>>();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = setTimeout(() => { pending.delete(id); cb(performance.now()); }, 16);
    pending.add(id); return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => { clearTimeout(id); pending.delete(id); });
  return pending;
}
function file(value: unknown) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const result = new File([text], 'agent-example.json', { type: 'application/json' });
  Object.defineProperty(result, 'text', { value: () => Promise.resolve(text) });
  return result;
}
function lastExport(): Session { return vi.mocked(exportSession).mock.calls.at(-1)![0]; }

it.each([
  ['mvp-v1', false], ['full-v1', false], ['full-v2', false], ['full-v2', true], ['full-v3', false], ['full-v3', true],
] as const)('runs %s (collection only: %s) in order and exports a valid sequence', (protocol, collectionOnly) => {
  const frames = rafClock();
  const fetcher = vi.fn().mockRejectedValue(new Error('No backend in this test.'));
  vi.stubGlobal('fetch', fetcher);
  render(<StrictMode><App protocol={protocol} collectionOnly={collectionOnly} /></StrictMode>);
  click('Start session');
  expect(screen.queryByRole('img', { name: 'Tracking area with a moving dot' })).toBeNull();
  tree(50);
  expect(screen.getByRole('heading', { name: 'Keep your pointer on the moving dot.' })).toBeVisible();
  expect(screen.queryByRole('img', { name: 'Drawing area' })).toBeNull();
  click('Start tracking');
  fireEvent.pointerMove(screen.getByRole('img', { name: 'Tracking area with a moving dot' }), { pointerType: 'mouse', pointerId: 1, clientX: 250, clientY: 180 });
  act(() => vi.advanceTimersByTime(20016));
  expect(screen.getByText('Tree 2 of 2')).toBeVisible();
  expect(screen.getByRole('heading', { name: ['full-v2', 'full-v3'].includes(protocol) ? 'Draw one simple tree.' : 'Draw a tree.' })).toBeVisible();
  expect(document.querySelector('svg')).toBeNull();
  tree(200);
  if (protocol !== 'mvp-v1') {
    fireEvent.input(screen.getByRole('textbox', { name: 'Your answer' }), { target: { value: 'private-test-answer' }, inputType: 'insertFromPaste' });
    click('Submit'); click('Close');
  }
  expect(screen.getByRole('img', { name: 'Overlaid trees' })).toBeVisible();
  expect(document.querySelectorAll('svg polyline')).toHaveLength(2);
  click('Export session');
  const session = parseSession(serializeSession(lastExport()));
  expect(session.protocolId).toBe(protocol);
  expect(session.status).toBe('complete');
  if (protocol === 'full-v2' || protocol === 'full-v3') {
    expect(session.events.filter(e => e.kind === 'trialStart' && e.trialId.startsWith('tree')).map(e => e.data?.guideTargetMs)).toEqual([30000, 30000]);
  }
  expect(session.events.filter(e => e.kind === 'trialStart').map(e => e.trialId)).toEqual(protocol === 'mvp-v1' ? ['tree1', 'tracking', 'tree2'] : ['tree1', 'tracking', 'tree2', 'text', 'loading']);
  expect(session.events.filter(e => e.kind === 'trialEnd')).toHaveLength(protocol === 'mvp-v1' ? 3 : 5);
  expect(JSON.stringify(session)).not.toContain('private-test-answer');
  expect(session.events.filter(e => e.kind === 'targetJump').map(e => e.data?.jumpIndex)).toEqual([1, 2]);
  if (protocol === 'full-v3') {
    expect(session.events.find(e => e.trialId === 'tracking' && e.kind === 'trialStart')?.data).toMatchObject({ trackingPresentation: 'random-waypoints-v1' });
    const withoutMarker = structuredClone(session);
    delete withoutMarker.events.find(e => e.trialId === 'tracking' && e.kind === 'trialStart')!.data!.trackingPresentation;
    expect(() => parseSession(JSON.stringify(withoutMarker))).toThrow();
  }
  click('Tree 1'); click('Play');
  click('Tree 2');
  expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(frames.size).toBe(0);
  if (collectionOnly) {
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Lab' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save to server' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Analyze drawing process' })).toBeNull();
    expect(screen.getByText(/send the JSON file and your participant code/)).toBeVisible();
  }
});

it('retries hidden tracking and stops without losing the completed first tree', () => {
  const frames = rafClock();
  render(<App protocol="mvp-v1" />); click('Start session'); tree(50); click('Start tracking');
  act(() => vi.advanceTimersByTime(64));
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
  visibility.mockReturnValue('visible');
  click('Retry'); click('Start tracking');
  act(() => vi.advanceTimersByTime(64));
  click('Stop session'); click('Export session');
  const session = parseSession(serializeSession(lastExport()));
  expect(session.status).toBe('incomplete');
  expect(session.events.filter(e => e.trialId === 'tracking' && e.kind === 'trialStart').map(e => e.attempt)).toEqual([1, 2]);
  expect(session.events.at(-1)?.data?.reason).toBe('session-stopped');
  expect(screen.getByRole('img', { name: 'Recorded tree' })).toBeVisible();
  expect(frames.size).toBe(0);
});

it('keeps an imported comparison separate and retains both sessions after a rejected import', async () => {
  render(<App />);
  await userEvent.upload(screen.getByLabelText('Import session file'), file(fixture));
  const other = { ...fixture, id: 'synthetic-second-session' };
  await userEvent.upload(screen.getByLabelText('Import session file'), file(other));
  const comparison = await screen.findByRole('region', { name: 'Imported comparison' });
  expect(within(comparison).getByText('Imported session: provenance not verified.')).toBeVisible();
  expect(within(comparison).getByText(other.id)).toBeInTheDocument();
  expect(screen.queryByText('Agent session', { exact: true })).toBeNull();
  click('Export session'); expect(lastExport()).toEqual(fixture);
  click('Export comparison'); expect(lastExport()).toEqual(other);
  await userEvent.upload(screen.getByLabelText('Import session file'), file('{broken'));
  expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON');
  click('Export session'); expect(lastExport()).toEqual(fixture);
  click('Export comparison'); expect(lastExport()).toEqual(other);
  click('Remove comparison');
  expect(screen.queryByRole('region', { name: 'Imported comparison' })).toBeNull();
});

it('imports and exports unchanged data in collection mode without contacting a backend', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<App collectionOnly />);
  expect(screen.getByText(/Interactions stay in this page/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Lab' })).toBeNull();
  await userEvent.upload(screen.getByLabelText('Import session file'), file(fixture));
  click('Export session');
  expect(lastExport()).toEqual(fixture);
  expect(fetcher).not.toHaveBeenCalled();
});
