import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../../contracts/examples/behavioral-index-v3.synthetic.json';
import { BehavioralLab } from './BehavioralLab';
import { createBehavioralReport, parseBehavioralReport } from '../api/client';

afterEach(() => vi.unstubAllGlobals());
const ids = fixture.records.map(record => record.sessionId);
it('explains that archived v2 reports must be recalculated, never silently reinterpreted', () => {
  expect(() => parseBehavioralReport({ ...fixture, analysisVersion: 'behavioral-index-v2' })).toThrow(/archived v2 report/i);
});
it('requests explicit pooling and explains contributions from Python', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(fixture)));
  vi.stubGlobal('fetch', fetcher);
  render(<BehavioralLab token="test-token" sessionIds={ids} onDisconnect={() => {}} />);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Pool different surface sizes for exploratory analysis'));
  fireEvent.click(screen.getByRole('button', { name: 'Calculate expanded index' }));
  await screen.findByText('Factor selection');
  expect(fetcher.mock.calls[0][0]).toBe('/api/lab/behavioral-report');
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ sessionIds: ids, poolSurfaces: true });
  expect(screen.getAllByText('Shape difference').length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: 'Export expanded report' })).toBeEnabled();
});

it('preserves a zero index and renders missing-data bounds separately', async () => {
  const data = structuredClone(fixture);
  const result = data.evaluation[0].results.baseline;
  result.index = null as never; result.lowerBound = .125; result.upperBound = .25;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
  render(<BehavioralLab token="test-token" sessionIds={ids} onDisconnect={() => {}} />);
  fireEvent.click(screen.getByLabelText('Pool different surface sizes for exploratory analysis'));
  fireEvent.click(screen.getByRole('button', { name: 'Calculate expanded index' }));
  await screen.findByText('Factor selection');
  expect(screen.getByText('Unavailable. Possible range: 0.125 to 0.25.')).toBeInTheDocument();
  expect(screen.getAllByText('0').length).toBeGreaterThan(0);
});

it('rejects a response for a different selection or missing factor keys', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(fixture))));
  await expect(createBehavioralReport({ sessionIds: ['unrelated'], poolSurfaces: true }, 'token')).rejects.toThrow(/invalid response/i);
  const broken = structuredClone(fixture);
  delete (broken.factors as Partial<typeof broken.factors>).shapeDistance;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(broken))));
  await expect(createBehavioralReport({ sessionIds: ids, poolSurfaces: true }, 'token')).rejects.toThrow(/invalid response/i);
});

it('clears a stale report when session selection changes', async () => {
  let resolve!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(r => { resolve = r; })));
  const view = render(<BehavioralLab token="token" sessionIds={ids} onDisconnect={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Calculate expanded index' }));
  view.rerender(<BehavioralLab token="token" sessionIds={['other']} onDisconnect={() => {}} />);
  resolve(new Response(JSON.stringify(fixture)));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Calculate expanded index' })).toBeEnabled());
  expect(screen.queryByText('Factor selection')).not.toBeInTheDocument();
});
