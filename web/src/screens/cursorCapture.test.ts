import { expect, it } from 'vitest';
import { createRecorder } from '../capture/recorder';
import { parseSession, serializeSession } from '../capture/io';
import type { Session } from '../contracts';
import fixture from '../../../contracts/examples/session-draw.synthetic.json';
import { createCursorCapture } from './cursorCapture';
import { stopSession } from './session';

function setup() {
  let time = 0;
  const base = createRecorder(fixture as Session, () => time);
  const capture = createCursorCapture(base, () => ({ width: 1000, height: 500 }));
  const start = () => capture.recorder.record({ trialId: 'tree1', attempt: 1, kind: 'trialStart', data: { width: 600, height: 360 } });
  const samples = () => base.snapshot('running').events.filter(e => e.kind === 'cursorSample');
  return { base, capture, start, samples, tick: (t: number) => { time = t; capture.sample(); }, time: (t: number) => { time = t; } };
}
const mouse = { clientX: 250, clientY: 100, pointerType: 'mouse', buttons: 0, isPrimary: true };

it('samples hover and held positions with actual times, not invented movement', () => {
  const s = setup(); s.capture.sample(); expect(s.samples()).toHaveLength(0);
  s.start(); s.time(12); s.capture.observe(mouse); s.tick(57); s.tick(122);
  expect(s.samples().map(e => e.tMs)).toEqual([0, 57, 122]);
  expect(s.samples()[0].data?.known).toBe(false);
  expect(s.samples()[1]).toMatchObject({ x: .25, y: .2, data: { source: 'observed', observedAtMs: 12, buttons: 0 } });
  expect(s.samples()[2]).toMatchObject({ x: .25, y: .2, data: { source: 'held', observedAtMs: 12 } });
  // Merely hovering must not change the existing classifier's input-mode stratum.
  expect(s.base.snapshot('running').inputMode).toBe('keyboard');
});

it('invalidates coordinates on loss of observation and never extends them outside the page', () => {
  const s = setup(); s.start(); s.capture.observe(mouse); s.tick(50);
  s.time(60); s.capture.invalidate('window-blurred'); s.tick(120);
  expect(s.samples().slice(-2).every(e => e.x === undefined && e.y === undefined && e.data?.known === false)).toBe(true);
  s.capture.observe({ ...mouse, clientX: -1 }); s.tick(170);
  expect(s.samples().at(-1)?.data?.known).toBe(false);
  s.capture.observe(mouse); s.tick(220); expect(s.samples().at(-1)?.data?.known).toBe(true);
});

it('does not hold a touch position after release or invent a second-finger cursor', () => {
  const s = setup(); s.start();
  s.capture.observe({ ...mouse, pointerType: 'touch', buttons: 1 }); s.tick(50);
  s.capture.observe({ ...mouse, clientX: 900, isPrimary: false }); s.tick(100);
  expect(s.samples().at(-1)?.x).toBe(.25);
  s.capture.release({ ...mouse, pointerType: 'touch' }); s.tick(150);
  expect(s.samples().at(-1)?.data?.reason).toBe('touch-released');
});

it('exports and imports valid samples, flushes before Stop, and stops recording afterwards', () => {
  const s = setup(); s.start(); s.capture.observe(mouse); s.tick(50); s.time(70);
  const ended = stopSession(s.capture.recorder);
  expect(ended.events.at(-1)?.kind).toBe('trialEnd');
  expect(ended.events.at(-2)?.kind).toBe('cursorSample');
  expect(parseSession(serializeSession(ended))).toEqual(ended);
  const n = s.samples().length; s.tick(120); s.capture.invalidate('pointer-left');
  expect(s.samples()).toHaveLength(n);
});

it('rejects unknown positions with coordinates and observations dated after their sample', () => {
  const s = setup(); s.start(); s.capture.observe(mouse); s.tick(50);
  const result = stopSession(s.capture.recorder);
  const badUnknown = structuredClone(result);
  badUnknown.events.find(e => e.kind === 'cursorSample')!.x = .5;
  expect(() => serializeSession(badUnknown)).toThrow();
  const badTime = structuredClone(result);
  badTime.events.find(e => e.kind === 'cursorSample' && e.data?.known === true)!.data!.observedAtMs = 99999;
  expect(() => serializeSession(badTime)).toThrow(/future/);
});
