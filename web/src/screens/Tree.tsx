import { useRef, useState } from 'react';
import type { Recorder, Session, TrialOutcome } from '../contracts';
import { DrawingCanvas } from '../probes/DrawingCanvas';
import { stopSession } from './session';

export function Tree({ recorder, onFinish }: { recorder: Recorder; onFinish: (session: Session) => void }) {
  const [attempt, setAttempt] = useState(1);
  const [outcome, setOutcome] = useState<TrialOutcome | null>(null);
  const finished = useRef(false);
  function complete(result: TrialOutcome) {
    if (finished.current) return;
    if (!result.valid) { setOutcome(result); return; }
    finished.current = true;
    onFinish(recorder.snapshot('complete'));
  }
  function stop() {
    if (finished.current) return;
    finished.current = true;
    onFinish(stopSession(recorder));
  }
  const retryMessage = outcome?.reason === 'tab-hidden'
    ? 'The tab was hidden. Start a new attempt when you are ready.'
    : outcome?.reason === 'surface-resized'
      ? 'The drawing area changed size. Start a new attempt at this size.'
      : 'This attempt could not be completed. You can try again.';
  return <section className="trial-screen" aria-labelledby="page-title">
    <div className="screen-heading">
      <div><p className="screen-caption">Tree 1</p><h1 id="page-title">Draw a tree.</h1></div>
      <button type="button" className="button secondary" onClick={stop}>Stop session</button>
    </div>
    <DrawingCanvas key={attempt} trialId="tree1" attempt={attempt}
      challengeSeed={recorder.snapshot('running').challengeSeed}
      record={event => { if (!finished.current) recorder.record(event); }} onComplete={complete} />
    {outcome && <div className="retry-notice">
      <p role="alert">{retryMessage}</p>
      <button type="button" className="button" onClick={() => { setOutcome(null); setAttempt(value => value + 1); }}>Retry</button>
    </div>}
  </section>;
}
