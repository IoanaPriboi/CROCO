import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Recorder, RecordEvent, Session, TrialId, TrialOutcome, TrialProps } from '../contracts';
import { stopSession } from './session';

export type ProbeScreenProps = {
  recorder: Recorder; challengeSeed: number; onAdvance: () => void;
  onFinish: (session: Session) => void; onEvent: RecordEvent; fits: boolean;
};

export function TrialFrame({ recorder, challengeSeed, onAdvance, onFinish, onEvent, fits, trialId, title, caption, children }:
  ProbeScreenProps & { trialId: TrialId; title: string; caption: string; children: (props: TrialProps) => ReactNode }) {
  const [attempt, setAttempt] = useState(1);
  const [outcome, setOutcome] = useState<TrialOutcome | null>(null);
  const finished = useRef(false);
  const record: RecordEvent = event => {
    if (finished.current) return;
    recorder.record(event); onEvent(event);
  };
  function complete(result: TrialOutcome) {
    if (finished.current) return;
    if (!result.valid) { setOutcome(result); return; }
    finished.current = true; onAdvance();
  }
  function stop() {
    if (finished.current) return;
    finished.current = true; onFinish(stopSession(recorder));
  }
  const reasons: Record<string, string> = {
    'tab-hidden': 'The tab was hidden. Start a new attempt when you are ready.',
    'surface-resized': 'The drawing area changed size. Restore the window size before retrying.',
    'frame-stall': 'The animation was interrupted. You can try again.',
  };
  return <section className="trial-screen" aria-labelledby="page-title">
    <div className="screen-heading">
      <div><p className="screen-caption">{caption}</p><h1 id="page-title" tabIndex={-1}>{title}</h1></div>
      <button type="button" className="button secondary" data-loading-action={trialId === 'loading' ? 'stop' : undefined} onClick={stop}>Stop session</button>
    </div>
    {!fits && <p className="notice" role="status">Restore the window size to keep the challenge areas the same size.</p>}
    <div inert={!fits}>
      {children({ trialId, attempt, challengeSeed, record, onComplete: complete })}
    </div>
    {outcome && <div className="retry-notice">
      <p role="alert">{reasons[outcome.reason ?? ''] ?? 'This attempt could not be completed. You can try again.'}</p>
      <button type="button" className="button" disabled={!fits} onClick={() => { setOutcome(null); setAttempt(value => value + 1); }}>Retry</button>
    </div>}
  </section>;
}
