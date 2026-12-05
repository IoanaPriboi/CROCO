import { useEffect, useMemo } from 'react';
import type { Recorder } from '../contracts';
import { createCursorCapture, CURSOR_SAMPLE_MS } from './cursorCapture';

export function useCursorRecorder(base: Recorder): Recorder {
  const capture = useMemo(() => createCursorCapture(base, () => ({ width: window.innerWidth, height: window.innerHeight })), [base]);
  useEffect(() => {
    const observe = (e: PointerEvent) => { if (!document.hidden) capture.observe(e); };
    const down = (e: PointerEvent) => { if (!document.hidden && e.isPrimary) { capture.observe(e); capture.sample(); } };
    const release = (e: PointerEvent) => { if (!document.hidden && e.isPrimary) capture.release(e); };
    const boundary = (e: PointerEvent) => { if (e.isPrimary && !e.relatedTarget) capture.invalidate('pointer-left'); };
    const cancel = (e: PointerEvent) => { if (e.isPrimary) capture.invalidate('pointer-cancelled'); };
    const blur = () => capture.invalidate('window-blurred');
    const visibility = () => capture.invalidate(document.hidden ? 'tab-hidden' : 'not-observed');
    const resize = () => capture.invalidate('viewport-resized');
    const visual = window.visualViewport;
    const visualChange = () => capture.invalidate('visual-viewport-changed');
    const timer = window.setInterval(() => { if (!document.hidden) capture.sample(); }, CURSOR_SAMPLE_MS);
    const handlers = { pointermove: observe, pointerdown: down, pointerup: release, pointerout: boundary, pointercancel: cancel };
    for (const [kind, handler] of Object.entries(handlers)) document.addEventListener(kind, handler as EventListener, { capture: true, passive: true });
    window.addEventListener('blur', blur);
    window.addEventListener('resize', resize);
    visual?.addEventListener('resize', visualChange);
    visual?.addEventListener('scroll', visualChange);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      for (const [kind, handler] of Object.entries(handlers)) document.removeEventListener(kind, handler as EventListener, true);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', resize);
      visual?.removeEventListener('resize', visualChange);
      visual?.removeEventListener('scroll', visualChange);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [capture]);
  return capture.recorder;
}
