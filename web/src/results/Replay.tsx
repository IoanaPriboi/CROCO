import { useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '../contracts';
import { drawingAttempt, drawingStrokes } from './drawing';
import { TreeOverlay } from './TreeOverlay';

export function Replay({ session, trialId = 'tree1' }: { session: Session; trialId?: 'tree1' | 'tree2' }) {
  const events = useMemo(() => drawingAttempt(session, trialId), [session, trialId]);
  const strokes = useMemo(() => drawingStrokes(session, trialId), [session, trialId]);
  const start = events.find(event => event.kind === 'trialStart');
  const end = events.find(event => event.kind === 'trialEnd');
  const duration = start && end ? end.tMs - start.tMs : 0;
  const [position, setPosition] = useState(duration);
  const [playing, setPlaying] = useState(false);
  const positionRef = useRef(position);
  positionRef.current = position;

  useEffect(() => {
    if (!playing) return;
    const from = positionRef.current;
    const began = performance.now();
    let frame = 0;
    function tick(now: number) {
      const next = Math.min(duration, from + now - began);
      setPosition(next);
      if (next >= duration) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  if (!start || !end || strokes.length === 0) return <div className="empty-result">
    <p>No completed drawing to replay.</p><p>Recorded events are still available in the session export.</p>
  </div>;

  const visible = strokes.map(stroke => stroke.filter(event => event.tMs <= start.tMs + position)).filter(stroke => stroke.length > 0);
  return <div className="replay">
    <TreeOverlay strokes={visible} width={Number(start.data?.width)} height={Number(start.data?.height)} />
    <label className="replay-timeline">Replay position
      <input type="range" min={0} max={Math.max(1, duration)} step="any" value={position}
        onChange={event => { setPlaying(false); setPosition(Number(event.target.value)); }} />
    </label>
    <div className="replay-controls">
      <button className="button" type="button" disabled={duration === 0} onClick={() => {
        if (playing) setPlaying(false);
        else { if (position >= duration) setPosition(0); setPlaying(true); }
      }}>{playing ? 'Pause' : 'Play'}</button>
      <button className="button secondary" type="button" onClick={() => { setPlaying(false); setPosition(0); }}>Restart</button>
      <span className="replay-time">{(position / 1000).toFixed(1)} / {(duration / 1000).toFixed(1)} s</span>
    </div>
  </div>;
}
