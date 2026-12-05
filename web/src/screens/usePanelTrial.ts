import { useLayoutEffect, useRef } from 'react';
import type { TrialProps, TrialEvent, EventKind, Scalar } from '../contracts';

/** Text/loading observe visibility and size without invalidating the attempt. */
export function usePanelTrial(props: TrialProps & { nowMs: () => number }, timeoutMs?: number, startData: Record<string, Scalar> = {}) {
  const panel = useRef<HTMLDivElement>(null);
  const latest = useRef(props); latest.current = props;
  const started = useRef<number | null>(null);
  const mounted = useRef(false);
  const ended = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsed = () => Math.max(0, latest.current.nowMs() - (started.current ?? latest.current.nowMs()));
  function record(kind: EventKind, data: Record<string, Scalar>, position: Pick<TrialEvent, 'x' | 'y' | 'pointerType'> = {}) {
    if (!mounted.current || ended.current) return;
    const { trialId, attempt } = latest.current;
    latest.current.record({ trialId, attempt, kind, data, ...position });
  }
  function finish(kind: 'submit' | 'loadingClose' | 'loadingTimeout', data?: Record<string, Scalar>) {
    if (!mounted.current || ended.current) return;
    const elapsedMs = elapsed();
    const actualKind = kind === 'loadingClose' && timeoutMs !== undefined && elapsedMs >= timeoutMs ? 'loadingTimeout' : kind;
    record(actualKind, kind === 'submit' ? data! : { elapsedMs });
    record('trialEnd', { valid: true, reason: null });
    ended.current = true;
    if (timer.current !== null) clearTimeout(timer.current);
    latest.current.onComplete({ valid: true, reason: null });
  }
  useLayoutEffect(() => {
    mounted.current = true;
    const element = panel.current!;
    let size = element.getBoundingClientRect();
    if (started.current === null) {
      started.current = latest.current.nowMs();
      record('trialStart', { ...startData, width: size.width, height: size.height,
        ...(props.trialId === 'loading' ? { pointerCapture: 'viewport-v1', moveSampleMinMs: 34 } : {}),
      });
    }
    function checkDeadline() {
      if (timeoutMs === undefined || ended.current) return;
      if (timer.current !== null) clearTimeout(timer.current);
      const remaining = timeoutMs - elapsed();
      if (remaining <= 0) finish('loadingTimeout');
      else timer.current = setTimeout(checkDeadline, remaining);
    }
    function visibility() {
      record('visibility', { hidden: document.visibilityState === 'hidden' });
      checkDeadline();
    }
    function resize() {
      const next = element.getBoundingClientRect();
      if (next.width !== size.width || next.height !== size.height) {
        size = next; record('resize', { width: next.width, height: next.height });
      }
    }
    let lastMoveMs = -Infinity;
    const pointerKinds = { pointerdown: 'pointerDown', pointermove: 'pointerMove', pointerup: 'pointerUp', pointercancel: 'pointerCancel' } as const;
    function pointer(event: PointerEvent) {
      if (!mounted.current || ended.current || document.visibilityState === 'hidden') return;
      if (timeoutMs !== undefined && elapsed() >= timeoutMs) { finish('loadingTimeout'); return; }
      const { pointerType, clientX, clientY } = event;
      const width = window.innerWidth, height = window.innerHeight;
      if (!['mouse', 'touch', 'pen'].includes(pointerType) || !Number.isFinite(clientX) || !Number.isFinite(clientY) || width <= 0 || height <= 0) return;
      const kind = pointerKinds[event.type as keyof typeof pointerKinds];
      const now = latest.current.nowMs();
      if (kind === 'pointerMove') {
        if (now - lastMoveMs < 34) return;
        lastMoveMs = now;
      }
      const target = event.target instanceof Element ? event.target : null;
      const action = target?.closest('[data-loading-action]')?.getAttribute('data-loading-action');
      const region = action === 'close' || action === 'stop' ? action : target && element.contains(target) ? 'panel' : 'page';
      record(kind, { coordinateSpace: 'viewport', viewportWidth: width, viewportHeight: height, region,
        button: event.button, buttons: event.buttons, pointerId: event.pointerId,
      }, { x: Math.max(0, Math.min(1, clientX / width)), y: Math.max(0, Math.min(1, clientY / height)), pointerType: pointerType as TrialEvent['pointerType'] });
    }
    // Capture before the close/stop click handler; never suppress scrolling or native input.
    const capturePointer = props.trialId === 'loading';
    if (capturePointer) for (const kind of Object.keys(pointerKinds)) document.addEventListener(kind, pointer as EventListener, { capture: true, passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(element);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pageshow', checkDeadline);
    window.addEventListener('resize', resize);
    checkDeadline();
    return () => {
      mounted.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', checkDeadline);
      window.removeEventListener('resize', resize);
      if (capturePointer) for (const kind of Object.keys(pointerKinds)) document.removeEventListener(kind, pointer as EventListener, true);
    };
    // The parent keys the component by trial and attempt. Callback refs stay current.
  }, []);
  return { panel, record, finish };
}
