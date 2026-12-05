import { useEffect, useRef, useState } from 'react';
import type { DrawingCanvasProps, RecordEvent } from '../contracts';
import { DrawingCanvas } from '../probes/DrawingCanvas';

const GUIDE_MS = 30000;

/** Observes the existing drawing lifecycle; never finishes or cancels a stroke. */
export function GuidedDrawing(props: DrawingCanvasProps & { nowMs: () => number }) {
  const latest = useRef(props); latest.current = props;
  const started = useRef<number | null>(null);
  const reminded = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [active, setActive] = useState(false);
  const [seconds, setSeconds] = useState(30);
  function clearTimer() {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }
  useEffect(() => clearTimer, []);
  function tick() {
    if (started.current === null || reminded.current || document.hidden) return;
    const elapsedMs = Math.max(0, latest.current.nowMs() - started.current);
    setSeconds(Math.max(0, Math.ceil((GUIDE_MS - elapsedMs) / 1000)));
    if (elapsedMs >= GUIDE_MS) {
      reminded.current = true;
      clearTimer();
      latest.current.record({ trialId: latest.current.trialId, attempt: latest.current.attempt,
        kind: 'drawingReminder', data: { elapsedMs } });
    }
  }
  const record: RecordEvent = event => {
    if (event.kind === 'trialStart') {
      props.record({ ...event, data: { ...event.data, drawingPresentation: 'single-tree-soft-30s-v1', guideTargetMs: GUIDE_MS } });
      started.current = props.nowMs(); reminded.current = false;
      setActive(true); setSeconds(30); clearTimer();
      timer.current = setInterval(tick, 250);
    } else {
      if (event.kind === 'trialEnd') { clearTimer(); started.current = null; setActive(false); }
      props.record(event);
    }
  };
  return <>
    <div className="drawing-guide">
      <p>Aim for about 30 seconds. Take more time if you need it.</p>
      <div className="drawing-guide-status">
        <span role="timer" aria-label="Drawing time guide" aria-live="off" hidden={!active || seconds === 0}>
          Time guide: 0:{String(seconds).padStart(2, '0')}
        </span>
        <span role="status">{active && seconds === 0 ? "Finish when you're ready." : ''}</span>
      </div>
    </div>
    <DrawingCanvas {...props} record={record} />
  </>;
}
