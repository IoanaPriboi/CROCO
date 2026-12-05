import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import { AnalysisPanel } from './AnalysisPanel';

const session = fixture as Session;
function result(id = session.id) { return { sessionId: id, features: { drawSpeedCV: { value: 0.125, reason: null }, treeSpeedChange: { value: 0, reason: null }, trackingError: { value: null, reason: 'insufficient-tracking-coverage' } }, flags: { drawSpeedCV: null, treeSpeedChange: null, trackingError: null }, configVersion: null, index: null, message: 'No compatible calibration available.' }; }
function response(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status }); }
afterEach(() => vi.unstubAllGlobals());
it('shows real values and missing-data reasons, saves only on request, and retries analysis after failure', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(response(result())).mockResolvedValueOnce(response({ id: session.id, saved: true }));
  vi.stubGlobal('fetch', fetcher);
  render(<AnalysisPanel session={session} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry analysis' }));
  expect(await screen.findByText('0.125')).toBeVisible();
  expect(screen.getByText('Insufficient tracking coverage')).toBeVisible();
  expect(screen.getByText('No compatible calibration available.')).toBeVisible();
  expect(fetcher.mock.calls.every(([, options]) => options.method === 'POST')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Save to server' }));
  expect(await screen.findByText('Saved to server.')).toBeVisible();
  expect(fetcher.mock.calls.at(-1)?.[1].method).toBe('PUT');
});
it('does not replace a new session with a late response from the previous session', async () => {
  let resolveOld!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; })).mockResolvedValueOnce(response({ ...result('synthetic-new'), message: 'New session analysis.' })));
  const view = render(<AnalysisPanel key="old" session={session} />);
  view.rerender(<AnalysisPanel key="new" session={{ ...session, id: 'synthetic-new' }} />);
  expect(await screen.findByText('New session analysis.')).toBeVisible();
  await act(async () => { resolveOld(response(result())); });
  expect(screen.queryByText('No compatible calibration available.')).toBeNull();
});
it('keeps analysis available after a save conflict and offers retry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response(result())).mockResolvedValueOnce(response({ detail: { code: 'id-conflict', message: 'Saved data differs. Choose a new session.' } }, 409)));
  render(<AnalysisPanel session={session} />);
  await screen.findByText('0.125');
  fireEvent.click(screen.getByRole('button', { name: 'Save to server' }));
  expect(await screen.findByText('Saved data differs. Choose a new session.')).toBeVisible();
  expect(screen.getByText('0.125')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Retry saving' })).toBeEnabled();
});
