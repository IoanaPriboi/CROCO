import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import App from '../App';
import { Lab } from './Lab';
import type { LabSession, Session, WeightConfig } from '../contracts';

const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const item = { session: fixture, metadata: null };
async function connect() {
  fireEvent.change(screen.getByLabelText('Operator token'), { target: { value: 'test-operator-secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await screen.findByRole('heading', { name: 'Saved sessions' });
}
afterEach(() => vi.unstubAllGlobals());
it('opens an operator screen without starting a participant session and clears token on exit', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ items: [] })));
  render(<App />); fireEvent.click(screen.getByRole('button', { name: 'Lab' })); await connect();
  expect(screen.getByText(/No saved sessions/)).toBeVisible();
  expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Back to CROCO' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lab' }));
  expect(screen.getByLabelText('Operator token')).toHaveValue('');
});
it('requires explicit participant metadata and records a human without an agent audit', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(response({ items: [item] })).mockImplementationOnce((_url, options) => Promise.resolve(response({ ...item, metadata: JSON.parse(options.body) })));
  vi.stubGlobal('fetch', fetcher); render(<Lab onClose={() => {}} />); await connect();
  fireEvent.click(screen.getByText('Edit metadata'));
  fireEvent.change(screen.getByLabelText('Participant or run group'), { target: { value: 'person-one' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save metadata' }));
  await screen.findByText('Metadata saved.');
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ participantGroupId: 'person-one', label: 'human', split: 'reference', auditedVisualOnly: null });
});
it('shows server cohort errors without inventing a configuration', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response({ items: [] })).mockResolvedValueOnce(response({ detail: { code: 'insufficient-data', message: 'Reference needs two different people.' } }, 422)));
  render(<Lab onClose={() => {}} />); await connect();
  fireEvent.click(screen.getByRole('button', { name: 'Calibration' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create baseline' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Reference needs two different people.');
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it.each([401, 503])('clears operator workspace after HTTP %s and allows reconnection', async status => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response({ items: [item] })).mockResolvedValueOnce(response({ detail: { code: 'access', message: 'Operator access unavailable.' } }, status)));
  render(<Lab onClose={() => {}} />); await connect();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh sessions' }));
  expect(await screen.findByLabelText('Operator token')).toHaveValue('');
  expect(screen.getByRole('alert')).toHaveTextContent('Operator access unavailable.');
  expect(screen.queryByText(fixture.id)).not.toBeInTheDocument();
});
it('does not reconnect when a pending login resolves after disconnecting', async () => {
  let resolve!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(r => { resolve = r; })));
  const view = render(<Lab onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText('Operator token'), { target: { value: 'test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  view.unmount(); resolve(response({ items: [item] }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Saved sessions' })).not.toBeInTheDocument());
});
it('compares both versions on the same held-out selection and keeps unavailable indices explicit', async () => {
  const items: LabSession[] = [
    ['r1', 'human', 'reference'], ['h1', 'human', 'weighting'], ['n1', 'agentNormal', 'weighting'],
    ['i1', 'agentInformed', 'weighting'], ['e1', 'human', 'evaluation'],
  ].map(([id, label, split]) => ({ session: { ...fixture, id } as Session, metadata: { participantGroupId: id, label, split, auditedVisualOnly: label === 'human' ? null : true } as LabSession['metadata'] }));
  const counts = { humanFlagged: 0, humanValid: 2, normalFlagged: 2, normalValid: 2, informedFlagged: 0, informedValid: 2 };
  const baseline: WeightConfig = { version: 'baseline-ui-test', phase: 'baseline', rules: { protocolId: 'mvp-v1', inputMode: 'mouse', surface: { width: 600, height: 360 }, referenceSessionIds: ['r1'], rules: {
    drawSpeedCV: { lower: 0, upper: 1 }, treeSpeedChange: { lower: 0, upper: 1 }, trackingError: { lower: 0, upper: 1 },
  } }, weightingSessionIds: ['h1', 'n1'], weights: { drawSpeedCV: 0.3, treeSpeedChange: 0.3, trackingError: 0.3 }, counts: { drawSpeedCV: counts, treeSpeedChange: counts, trackingError: counts } };
  const adapted: WeightConfig = { ...baseline, version: 'adapted-ui-test', phase: 'adapted', weightingSessionIds: ['h1', 'n1', 'i1'], weights: { drawSpeedCV: 0.15, treeSpeedChange: 0.15, trackingError: 0.3 } };
  const evaluationBodies: unknown[] = [];
  const fetcher = vi.fn(async (url: string, options: RequestInit) => {
    if (url.endsWith('/sessions')) return response({ items });
    const body = JSON.parse(options.body as string);
    if (url.endsWith('/recalibrate')) return response(body.phase === 'baseline' ? baseline : adapted);
    evaluationBodies.push(body);
    return response({ configVersion: body.configVersion, results: [{ sessionId: 'e1', configVersion: body.configVersion, index: null, flags: { drawSpeedCV: null, treeSpeedChange: null, trackingError: null },
      features: { drawSpeedCV: { value: null, reason: 'insufficient-tree1-samples' }, treeSpeedChange: { value: null, reason: 'insufficient-tree1-samples' }, trackingError: { value: 0.1, reason: null } }, message: 'Not enough data for an index.' }] });
  });
  vi.stubGlobal('fetch', fetcher); render(<Lab onClose={() => {}} />); await connect();
  fireEvent.click(screen.getByRole('button', { name: 'Select labeled sessions' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calibration' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create baseline' })); await screen.findByRole('heading', { name: 'Baseline weights' });
  fireEvent.click(screen.getByRole('button', { name: 'Create adapted' })); await screen.findByRole('heading', { name: 'Adapted weights' });
  fireEvent.click(screen.getByRole('button', { name: 'Evaluation' }));
  fireEvent.click(screen.getByRole('button', { name: 'Compare baseline and adapted' }));
  await waitFor(() => expect(screen.getAllByRole('heading', { name: 'Evaluation results' })).toHaveLength(2));
  expect(evaluationBodies).toEqual([{ configVersion: 'baseline-ui-test', sessionIds: ['e1'] }, { configVersion: 'adapted-ui-test', sessionIds: ['e1'] }]);
  expect(screen.getAllByText('Unavailable')).toHaveLength(2);
  expect(screen.getAllByText('Not enough data for an index.')).toHaveLength(2);
});
