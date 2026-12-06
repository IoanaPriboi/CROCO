import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../../contracts/examples/behavioral-index-v3.synthetic.json';
import sessionFixture from '../../../contracts/examples/session-complete.synthetic.json';
import type { Session } from '../contracts';
import { FixedIndexPanel } from './FixedIndexPanel';
import { analyzeFixedIndex } from '../api/client';

const session = sessionFixture as Session;
const result = () => ({ analysisVersion: 'behavioral-index-v3', sessionId: session.id,
  configVersion: fixture.configVersion, phase: 'adapted', pooledSurfaces: true,
  maximumIndex: .5, score: structuredClone(fixture.evaluation[0].results.adapted) });
const response = (data: unknown) => new Response(JSON.stringify(data));
afterEach(() => vi.unstubAllGlobals());

it('explains a zero score in green and keeps technical details collapsed', async () => {
  const fetcher = vi.fn().mockResolvedValue(response(result()));
  vi.stubGlobal('fetch', fetcher);
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Within the human reference range')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--within');
  expect(screen.getByText('Experimental index: 0.000')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Experimental index: 0.000')).toBeVisible();
  expect(fetcher.mock.calls[0][0]).toBe('/api/analyze-v3');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('marks a positive score as differences, never as an AI verdict, even when rounded to zero', async () => {
  const data = result(); data.score.index = .00001;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Differences from the human reference detected')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--different');
  expect(screen.getByText(/People can show these differences too/)).toBeVisible();
});

it('keeps a configuration with no active weight neutral rather than showing a green check', async () => {
  const data = result(); data.maximumIndex = 0;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Result unavailable')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--neutral');
});

it('shows missing-data bounds rather than a zero score', async () => {
  const data = result(); data.score.index = null as never;
  data.score.lowerBound = .1; data.score.upperBound = .2;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Not enough data for a complete result')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--neutral');
  expect(screen.getByText('Incomplete score. Possible range: 0.100 to 0.200.')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Incomplete score. Possible range: 0.100 to 0.200.')).toBeVisible();
  expect(screen.queryByText('0.000')).toBeNull();
});

it('offers retry on offline errors and rejects mismatched session responses', async () => {
  const data = result(); data.sessionId = 'wrong-session';
  const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(() => Promise.resolve(response(data)));
  vi.stubGlobal('fetch', fetcher);
  render(<FixedIndexPanel session={session} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry score' }));
  expect(await screen.findByText('Invalid response for the fixed v3 index.')).toBeVisible();
  await expect(analyzeFixedIndex(session)).rejects.toThrow(/Invalid response/);
});

it('does not display an old session score after switching sessions', async () => {
  let resolve!: (value: Response) => void;
  const newer = { ...session, id: 'new-session' };
  vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => new Promise(r => { resolve = r; }))
    .mockResolvedValueOnce(response({ ...result(), sessionId: newer.id, configVersion: 'new-config' })));
  const view = render(<FixedIndexPanel session={session} />);
  view.rerender(<FixedIndexPanel session={newer} />);
  await screen.findByText('Configuration: new-config');
  await act(async () => { resolve(response(result())); });
  expect(screen.queryByText(`Configuration: ${fixture.configVersion}`)).toBeNull();
});
