import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DrawingAnalysis, Session } from '../contracts';
import sessionFixture from '../../../contracts/examples/session-complete.synthetic.json';
import reportFixture from '../../../contracts/examples/drawing-analysis.synthetic.json';
import { DrawingDetails } from './DrawingDetails';

const session = sessionFixture as Session;
afterEach(() => vi.unstubAllGlobals());
it('requests details only on demand and shows unavailable metrics with a reason', async () => {
  const report = structuredClone(reportFixture) as DrawingAnalysis;
  report.comparison.shapeDistance = { value: null, reason: 'incomplete-path-observation', sampleCount: 0 };
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(report)));
  vi.stubGlobal('fetch', fetcher);
  render(<DrawingDetails session={session} />);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Analyze drawing process' }));
  await screen.findByText('Shape distance');
  expect(screen.getByText('Incomplete path observation')).toBeInTheDocument();
  expect(screen.getByText(/do not determine whether someone is human/i)).toBeInTheDocument();
  expect(fetcher.mock.calls[0][0]).toBe('/api/drawing-analysis');
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(session);
});
it('rejects a wrong-session response while retaining a retry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...reportFixture, sessionId: 'wrong' }))));
  render(<DrawingDetails session={session} />);
  fireEvent.click(screen.getByRole('button', { name: 'Analyze drawing process' }));
  await screen.findByText(/invalid response/i);
  expect(screen.getByRole('button', { name: 'Retry drawing analysis' })).toBeEnabled();
});
it('does not display stale details when a different session replaces the first', async () => {
  let resolve!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise<Response>(r => { resolve = r; })));
  const { rerender } = render(<DrawingDetails session={session} />);
  fireEvent.click(screen.getByRole('button', { name: 'Analyze drawing process' }));
  rerender(<DrawingDetails session={{ ...session, id: 'next-session' }} />);
  resolve(new Response(JSON.stringify(reportFixture)));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Analyze drawing process' })).toBeEnabled());
  expect(screen.queryByText('Shape distance')).not.toBeInTheDocument();
});
