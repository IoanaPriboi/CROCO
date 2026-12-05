import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import type { WeightConfig } from '../contracts';
import * as api from './client';

const config: WeightConfig = {
  version: 'baseline-test', phase: 'baseline',
  rules: { protocolId: 'mvp-v1', inputMode: 'mouse', surface: { width: 600, height: 360 }, referenceSessionIds: ['r1', 'r2'], rules: {
    drawSpeedCV: { lower: 0, upper: 1 }, treeSpeedChange: { lower: 0, upper: 2 }, trackingError: { lower: 0, upper: 1 },
  } }, weightingSessionIds: ['w1', 'w2'], weights: { drawSpeedCV: 0.1, treeSpeedChange: 0, trackingError: 0.2 },
  counts: Object.fromEntries(['drawSpeedCV', 'treeSpeedChange', 'trackingError'].map(id => [id, { humanFlagged: 1, humanValid: 2, normalFlagged: 2, normalValid: 2, informedFlagged: 0, informedValid: 0 }])) as WeightConfig['counts'],
};
const item = { session: fixture, metadata: null };
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
afterEach(() => vi.unstubAllGlobals());

it('lists validated sessions with authorization only in this request header', async () => {
  const fetcher = vi.fn().mockResolvedValue(response({ items: [item] })); vi.stubGlobal('fetch', fetcher);
  expect(await api.listLabSessions('operator-test-only')).toEqual({ items: [item] });
  expect(fetcher.mock.calls[0][0]).toBe('/api/lab/sessions');
  expect(fetcher.mock.calls[0][1].headers.Authorization).toBe('Bearer operator-test-only');
  expect(fetcher.mock.calls[0][1].body).toBeUndefined();
});
it.each([401, 503])('preserves HTTP %s so the operator can reconnect', async status => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ detail: { code: 'lab', message: 'Lab access unavailable.' } }, status)));
  await expect(api.listLabSessions('test')).rejects.toMatchObject({ status, message: 'Lab access unavailable.' });
});
it('rejects invalid session data and an unaudited agent response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response({ items: [{ ...item, session: { ...fixture, status: 'invalid' } }] }))
    .mockResolvedValueOnce(response({ items: [{ ...item, metadata: { participantGroupId: 'agent', label: 'agentNormal', split: 'weighting', auditedVisualOnly: false } }] })));
  await expect(api.listLabSessions('test')).rejects.toThrow(/invalid response/i);
  await expect(api.listLabSessions('test')).rejects.toThrow(/invalid response/i);
});
it('patches explicit operator metadata and rejects a different session response', async () => {
  const metadata = { participantGroupId: 'person-1', label: 'human' as const, split: 'reference' as const, auditedVisualOnly: null };
  const fetcher = vi.fn().mockResolvedValueOnce(response({ ...item, metadata })).mockResolvedValueOnce(response({ ...item, metadata })); vi.stubGlobal('fetch', fetcher);
  expect((await api.setLabMetadata(fixture.id, metadata, 'test')).metadata).toEqual(metadata);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(metadata);
  expect(fetcher.mock.calls[0][1].method).toBe('PATCH');
  await expect(api.setLabMetadata('different', metadata, 'test')).rejects.toThrow(/invalid response/i);
});
it('returns server weights, rejects nonfinite weights and wrong configuration phases', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(response(config))
    .mockResolvedValueOnce(new Response(JSON.stringify(config).replace('"drawSpeedCV":0.1', '"drawSpeedCV":1e999')))
    .mockResolvedValueOnce(response({ ...config, phase: 'adapted' })); vi.stubGlobal('fetch', fetcher);
  const request = { phase: 'baseline' as const, referenceIds: ['r1', 'r2'], weightingIds: ['w1', 'w2'] };
  expect(await api.recalibrate(request, 'test')).toEqual(config);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(request);
  await expect(api.recalibrate(request, 'test')).rejects.toThrow(/invalid response/i);
  await expect(api.recalibrate(request, 'test')).rejects.toThrow(/invalid response/i);
});
it('accepts a full-v3 configuration returned by the calibration server', async () => {
  const randomized: WeightConfig = { ...config, rules: { ...config.rules, protocolId: 'full-v3' } };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(randomized)));
  expect(await api.recalibrate({ phase: 'baseline', referenceIds: ['r1', 'r2'], weightingIds: ['w1', 'w2'] }, 'test')).toEqual(randomized);
});
it('evaluates the requested version and rejects missing or unrelated results', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response({ configVersion: 'wrong', results: [] }))
    .mockResolvedValueOnce(response({ configVersion: 'baseline-test', results: [] })));
  const request = { configVersion: 'baseline-test', sessionIds: ['e1'] };
  await expect(api.evaluate(request, 'test')).rejects.toThrow(/invalid response/i);
  await expect(api.evaluate(request, 'test')).rejects.toThrow(/invalid response/i);
});
