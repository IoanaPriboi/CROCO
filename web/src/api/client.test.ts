import { afterEach, expect, it, vi } from 'vitest';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-complete.synthetic.json';
import { analyzeSession, saveSession } from './client';

const session = fixture as Session;
const analysis = { sessionId: session.id, features: { drawSpeedCV: { value: 0.1, reason: null }, treeSpeedChange: { value: 0.2, reason: null }, trackingError: { value: null, reason: 'insufficient-tracking-coverage' } }, flags: { drawSpeedCV: null, treeSpeedChange: null, trackingError: null }, configVersion: null, index: null, message: 'No compatible calibration available.' };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
function response(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }
it('posts exact session data to relative analysis URL and preserves unavailable values', async () => {
  const fetcher = vi.fn().mockResolvedValue(response(analysis)); vi.stubGlobal('fetch', fetcher);
  expect(await analyzeSession(session)).toEqual(analysis);
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe('/api/analyze'); expect(options.method).toBe('POST');
  expect(JSON.parse(options.body)).toEqual(session);
  expect(options.headers).toEqual({ 'Content-Type': 'application/json' });
});
it('saves via idempotent PUT without an operator token', async () => {
  const fetcher = vi.fn().mockResolvedValue(response({ id: session.id, saved: true })); vi.stubGlobal('fetch', fetcher);
  expect(await saveSession(session)).toEqual({ id: session.id, saved: true });
  expect(fetcher.mock.calls[0][0]).toBe('/api/sessions/synthetic-mvp-complete');
  expect(fetcher.mock.calls[0][1].method).toBe('PUT');
  expect(fetcher.mock.calls[0][1].headers.Authorization).toBeUndefined();
});
it.each([
  [409, { detail: { code: 'id-conflict', message: 'This session id already has different data.' } }, 'different data'],
  [422, { detail: [{ loc: ['body', 'id'], msg: 'Field required', input: 'do not display' }] }, 'Field required'],
])('reports HTTP %s without discarding session data', async (status, body, message) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(body, status)));
  await expect(saveSession(session)).rejects.toThrow(message);
});
it('reports a disconnected server', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(analyzeSession(session)).rejects.toThrow(/unavailable/i);
});
it('rejects malformed or wrong-session successful responses', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(response({ ...analysis, sessionId: 'someone-else' })).mockResolvedValueOnce(response({ ...analysis, index: 50 })).mockResolvedValueOnce(response({ id: 'someone-else', saved: true }));
  vi.stubGlobal('fetch', fetcher);
  await expect(analyzeSession(session)).rejects.toThrow(/invalid response/i);
  await expect(analyzeSession(session)).rejects.toThrow(/invalid response/i);
  await expect(saveSession(session)).rejects.toThrow(/invalid response/i);
});
it('bounds a stalled request so Retry remains possible', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn((_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  })));
  const pending = expect(analyzeSession(session)).rejects.toThrow(/timed out/i);
  await vi.advanceTimersByTimeAsync(10000); await pending;
});
it('rejects a numeric overflow in a successful response instead of displaying Infinity', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(analysis).replace('"value":0.1', '"value":1e999'), { status: 200 })));
  await expect(analyzeSession(session)).rejects.toThrow(/invalid response/i);
});
