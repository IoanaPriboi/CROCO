import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../contracts';
import { exportFileName, exportSession, parseSession, serializeSession } from './io';
import { validateSession } from './validation';

const validFiles = import.meta.glob('../../../contracts/examples/session-*.synthetic.json', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const invalidFiles = import.meta.glob('../../../contracts/examples/invalid/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const invalidCases = JSON.parse(
  Object.values(
    import.meta.glob('../../../contracts/examples/invalid-cases.json', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>,
  )[0],
) as { file: string; stage: string }[];

const draw = () => JSON.parse(validFiles['../../../contracts/examples/session-draw.synthetic.json']) as Session;

describe('published fixtures', () => {
  it('finds the fixtures', () => {
    expect(Object.keys(validFiles).length).toBeGreaterThanOrEqual(6);
    expect(invalidCases.length).toBe(Object.keys(invalidFiles).length);
  });

  it.each(Object.entries(validFiles))('accepts %s and round-trips it unchanged', (_name, raw) => {
    const parsed = parseSession(raw);
    expect(parsed).toEqual(JSON.parse(raw));
    expect(parseSession(serializeSession(parsed))).toEqual(parsed);
  });

  it.each(invalidCases)('rejects $file ($stage)', ({ file }) => {
    const raw = invalidFiles[`../../../contracts/examples/${file}`];
    expect(raw).toBeDefined();
    expect(() => parseSession(raw)).toThrow(/^This file is not a valid CROCO session: /);
  });
});

describe('parseSession', () => {
  it('rejects malformed JSON with an explanation', () => {
    expect(() => parseSession('{"schemaVersion": 1,')).toThrow('it is not valid JSON');
  });

  it('rejects input larger than 5 MiB', () => {
    expect(() => parseSession(' '.repeat(5 * 1024 * 1024 + 1))).toThrow('larger than 5 MiB');
  });

  it('rejects numbers that overflow to Infinity', () => {
    const raw = JSON.stringify(draw()).replace('"challengeSeed":42', '"challengeSeed":1e400');
    expect(raw).toContain('1e400');
    expect(() => parseSession(raw)).toThrow('not a finite number');
  });

  it('rejects a reversed timestamp', () => {
    const s = draw();
    s.events[2].tMs = s.events[1].tMs - 1;
    expect(() => validateSession(s)).toThrow('earlier than the previous event');
  });

  it('rejects an event after trialEnd', () => {
    const s = draw();
    const end = s.events[s.events.length - 1];
    s.events.push({ ...end, kind: 'pointerMove', x: 0.5, y: 0.5, pointerType: 'mouse', strokeId: 99, data: undefined });
    delete s.events[s.events.length - 1].data;
    expect(() => validateSession(s)).toThrow('outside an active attempt');
  });

  it('rejects complete without the required trials', () => {
    const s = draw();
    s.protocolId = 'mvp-v1';
    expect(() => validateSession(s)).toThrow('did not end validly: tracking, tree2');
  });

  it('rejects a finished session with an open attempt but allows running', () => {
    const s = draw();
    s.events.pop();
    s.status = 'incomplete';
    expect(() => validateSession(s)).toThrow('still open');
    s.status = 'running';
    expect(() => validateSession(s)).not.toThrow();
  });

  it('rejects NaN passed directly and too many events', () => {
    const s = draw();
    s.viewport.dpr = Number.NaN;
    expect(() => validateSession(s)).toThrow('not a finite number');
    const big = { ...draw(), events: new Array(100001).fill(draw().events[0]) };
    expect(() => validateSession(big)).toThrow('limit is 100000');
  });
});

describe('exportSession', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('downloads croco-<id>.json and revokes the object URL', async () => {
    vi.useFakeTimers();
    const create = vi.fn(() => 'blob:test');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const s = { ...draw(), status: 'incomplete' as const };
    s.events.pop();
    s.events.push({ trialId: 'tree1', attempt: 1, kind: 'trialEnd', tMs: s.events[s.events.length - 1].tMs, data: { valid: false, reason: 'session-stopped' } });
    exportSession(s);
    expect(click).toHaveBeenCalledOnce();
    const anchor = click.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('croco-synthetic-draw-complete.json');
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    expect(await blob.text()).toBe(serializeSession(s));
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:test');
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('sanitizes the file name', () => {
    expect(exportFileName({ ...draw(), id: '../x y' })).toBe('croco-___x_y.json');
  });
});
