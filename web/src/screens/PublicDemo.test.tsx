import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../App';
import session from '../../../contracts/examples/session-complete.synthetic.json';
import report from '../../../contracts/examples/behavioral-index-v3.synthetic.json';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('public mode explains transmission, hides operator tools and requests only the remote fixed score', async () => {
  vi.stubEnv('MODE', 'public');
  vi.stubEnv('VITE_SCORING_API_URL', 'https://scoring.example');
  const score = structuredClone(report.evaluation[0].results.adapted);
  score.index = 0;
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({
    analysisVersion: 'behavioral-index-v3', sessionId: session.id, configVersion: report.configVersion,
    phase: 'adapted', pooledSurfaces: true, maximumIndex: .5, score,
  }))));
  vi.stubGlobal('fetch', fetcher);
  render(<App />);
  expect(screen.queryByRole('button', { name: 'Lab' })).toBeNull();
  expect(screen.getByText('Interactions are sent to our server to calculate your result. Sessions are not saved.')).toBeVisible();
  const file = new File([JSON.stringify(session)], 'synthetic.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify(session) });
  fireEvent.change(screen.getByLabelText('Import session file', { exact: true }), { target: { files: [file] } });
  expect(await screen.findByText('Score calculated. Demo comparison unavailable.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export session' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Save to server' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Analyze drawing process' })).toBeNull();
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher.mock.calls[0][0]).toBe('https://scoring.example/api/analyze-v3');
});

it('collection mode continues to make no server requests', async () => {
  vi.stubEnv('MODE', 'collection');
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  render(<App />);
  expect(screen.getByText('Interactions stay in this page until you export a file.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Lab' })).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});
