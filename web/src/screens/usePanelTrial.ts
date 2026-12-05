import { useLayoutEffect, useRef } from 'react';
import type { TrialProps, EventKind, Scalar } from '../contracts';

/** Text/loading observe visibility and size without invalidating the attempt. */
export function usePanelTrial(props: TrialProps & { nowMs: () => number }, timeoutMs?: number) {
  const panel = useRef<HTMLDivElement>(null);
  const latest = useRef(props); latest.current = props;
  const started = useRef<number | null>(null);
  const mounted = useRef(false);
  const ended = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsed = () => Math.max(0, latest.current.nowMs() - (started.current ?? latest.current.nowMs()));
  function record(kind: EventKind, data: Record<string, Scalar>) {
    if (!mounted.current || ended.current) return;
    const { trialId, attempt } = latest.current;
    latest.current.record({ trialId, attempt, kind, data });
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
      record('trialStart', { width: size.width, height: size.height });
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
    };
    // The parent keys the component by trial and attempt. Callback refs stay current.
  }, []);
  return { panel, record, finish };
}
