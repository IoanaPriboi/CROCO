import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../../contracts/examples/behavioral-index-v3.synthetic.json';
import sessionFixture from '../../../contracts/examples/session-complete.synthetic.json';
import type { Session } from '../contracts';
import { FixedIndexPanel } from './FixedIndexPanel';
import { analyzeFixedIndex } from '../api/client';
import threshold from './demo-threshold.json';

const session = sessionFixture as Session;
const result = () => ({ analysisVersion: 'behavioral-index-v3', sessionId: session.id,
  configVersion: threshold.configVersion, phase: 'adapted', pooledSurfaces: true,
  maximumIndex: .5, score: structuredClone(fixture.evaluation[0].results.adapted) });
const response = (data: unknown) => new Response(JSON.stringify(data));
afterEach(() => vi.unstubAllGlobals());

it('explains a zero score in green and keeps technical details collapsed', async () => {
  const fetcher = vi.fn().mockResolvedValue(response(result()));
  vi.stubGlobal('fetch', fetcher);
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Human-like behavior')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--within');
  expect(screen.getByText('Experimental index: 0.000')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Experimental index: 0.000')).toBeVisible();
  expect(fetcher.mock.calls[0][0]).toBe('/api/analyze-v3');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('marks a score strictly above the threshold as higher, never as an AI verdict', async () => {
  const data = result(); data.score.index = threshold.threshold + .00001;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Automation-like behavior')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--different');
  expect(screen.getByText('Experimental classification')).toBeVisible();
  expect(screen.getByText(/People can show these differences too/)).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText(/People can show these differences too/)).toBeVisible();
});

it('keeps a configuration with no active weight neutral rather than showing a green check', async () => {
  const data = result(); data.maximumIndex = 0;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Inconclusive result')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--neutral');
});

it('shows green with collapsed bounds when the entire partial range is below the threshold', async () => {
  const data = result(); data.score.index = null as never;
  data.score.lowerBound = .036; data.score.upperBound = .186; data.score.coverage = .718;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Human-like behavior')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--within');
  expect(screen.getByText('Partial comparison')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Partial comparison')).toBeVisible();
  expect(screen.getByText('Possible index: 0.036 to 0.186')).toBeVisible();
  expect(screen.getByText(/71.8% of the active indicator weight/)).toBeVisible();
  expect(screen.queryByText(/Experimental index:/)).toBeNull();
});

it('keeps an interval that crosses the threshold inconclusive', async () => {
  const data = result(); data.score.index = null as never;
  data.score.lowerBound = .1; data.score.upperBound = .4; data.score.coverage = .7;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Inconclusive result')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--neutral');
  expect(screen.getByText('Partial comparison')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Partial comparison')).toBeVisible();
  expect(screen.getByText('Possible index: 0.100 to 0.400')).toBeVisible();
});

it('never claims a match when no active indicators are available', async () => {
  const data = result(); data.score.index = null as never;
  data.score.lowerBound = 0; data.score.upperBound = .5; data.score.coverage = 0;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Inconclusive result')).toBeVisible();
  expect(screen.queryByText('Human-like behavior')).toBeNull();
  expect(screen.queryByText('Partial comparison')).toBeNull();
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
  expect(screen.queryByText(`Configuration: ${threshold.configVersion}`)).toBeNull();
});

it.each([0.1, threshold.threshold])('includes a complete score %s at or below the threshold', async index => {
  const data = result(); data.score.index = index;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Human-like behavior')).toBeVisible();
});

it('shows red for an entirely above-threshold partial interval', async () => {
  const data = result(); data.score.index = null as never;
  data.score.lowerBound = .4; data.score.upperBound = .5; data.score.coverage = .8;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Automation-like behavior')).toBeVisible();
  expect(screen.getByText('Partial comparison')).not.toBeVisible();
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Partial comparison')).toBeVisible();
});

it('does not apply the frozen threshold to another scoring configuration', async () => {
  const data = result(); data.configVersion = 'another-config';
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
  render(<FixedIndexPanel session={session} />);
  expect(await screen.findByText('Inconclusive result')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Session result' })).toHaveClass('fixed-index-panel--neutral');
  fireEvent.click(screen.getByText('About this score'));
  expect(screen.getByText('Experimental index: 0.000')).toBeVisible();
});
