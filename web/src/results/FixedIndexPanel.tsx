import { useEffect, useState } from 'react';
import type { FixedIndexResult, Session } from '../contracts';
import { analyzeFixedIndex } from '../api/client';
import demoThreshold from './demo-threshold.json';

export function FixedIndexPanel({ session, refreshKey = 0 }: { session: Session; refreshKey?: number }) {
  const [result, setResult] = useState<FixedIndexResult | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setResult(null); setError('');
    analyzeFixedIndex(session).then(value => { if (active) setResult(value); }, reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Score unavailable. You can still export your session.');
    });
    return () => { active = false; };
  }, [session, refreshKey, retry]);
  const comparable = result !== null && result.score.index !== null && result.maximumIndex > 0;
  const partial = result !== null && result.maximumIndex > 0 && result.score.index === null
    && result.score.lowerBound !== null && result.score.upperBound !== null && (result.score.coverage ?? 0) > 0;
  const configured = result?.configVersion === demoThreshold.configVersion && result.phase === demoThreshold.phase;
  const lower = comparable ? result.score.index : partial ? result.score.lowerBound : null;
  const upper = comparable ? result.score.index : partial ? result.score.upperBound : null;
  const state = configured && lower !== null && upper !== null
    ? upper <= demoThreshold.threshold ? 'within' : lower > demoThreshold.threshold ? 'different' : 'neutral'
    : 'neutral';
  const headline = state === 'within' ? 'Within the demo human range'
    : state === 'different' ? 'Above the demo human range'
    : (comparable || partial) && !configured ? 'Score calculated. Demo comparison unavailable.'
    : partial ? 'Result overlaps the demo threshold'
    : result?.maximumIndex === 0 ? 'Result unavailable' : 'Session recorded. Comparison unavailable.';
  return <section className={`fixed-index-panel fixed-index-panel--${state}`} aria-label="Session result">
    <p className="screen-caption">Your result</p>
    {!result && !error && <p role="status">Checking your session...</p>}
    {error && <><p role="status">{error}</p><button className="button secondary" onClick={() => setRetry(n => n + 1)}>Retry score</button></>}
    {result && <>
      <div className="fixed-index-outcome" role="status">
        <svg className="fixed-index-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <circle cx="16" cy="16" r="14" />
          <path d={state === 'within' ? 'M9 16l5 5 9-10' : state === 'different' ? 'M11 11l10 10M21 11L11 21' : 'M10 16h12'} />
        </svg>
        <h2>{headline}</h2>
      </div>
      <p>{state === 'within' ? 'Your result falls below the exploratory demo threshold. This does not confirm that someone is human.'
        : state === 'different' ? 'Your result exceeds the exploratory demo threshold. People can show these differences too; this does not mean AI.'
        : (comparable || partial) && !configured ? 'No matching demo threshold is available for this scoring configuration. Your score is shown in the details.'
        : partial ? 'The available data cannot place your result on either side of the threshold. This is inconclusive, not a failed test.'
        : 'We cannot make a complete comparison for this session. You can still view your drawings and export your data.'}</p>
      {partial && <div>
        <p><strong>Partial comparison</strong></p>
        <p>Possible index: {result.score.lowerBound!.toFixed(3)} to {result.score.upperBound!.toFixed(3)}</p>
        <p>This comparison uses {(100 * result.score.coverage!).toFixed(1)}% of the active indicator weight. Completing every trial does not guarantee that every indicator can be measured.</p>
      </div>}
      <details><summary>About this score</summary>
        {configured && <p>Exploratory demo threshold: {demoThreshold.threshold.toFixed(4)}. Fitted on {demoThreshold.humanPeople} people ({demoThreshold.humanSessions} human sessions) and {demoThreshold.normalRuns + demoThreshold.informedRuns} agent runs in the weighting set. The same set was used for weights. This is not independent validation.</p>}
        {result.score.index !== null ? <p>Experimental index: {result.score.index.toFixed(3)}</p>
          : <p>{result.score.lowerBound !== null && result.score.upperBound !== null
            ? `Incomplete score. Possible range: ${result.score.lowerBound.toFixed(3)} to ${result.score.upperBound.toFixed(3)}.`
            : 'Score unavailable for this session.'}</p>}
        <p>Higher values mean more weighted differences from the human reference recordings. This is not a probability or a human/AI verdict.</p>
        <p>{result.score.message}</p>
        <p>Fixed adapted configuration. Maximum possible index: {result.maximumIndex.toFixed(3)}. No recalibration for this session.</p>
        {result.score.coverage !== null && <p>Available active weight: {(100 * result.score.coverage).toFixed(1)}%.</p>}
        {result.pooledSurfaces && <p>This exploratory configuration pools screen sizes. Device and participant effects cannot be separated.</p>}
        <p className="lab-id">Configuration: {result.configVersion}</p>
      </details>
    </>}
  </section>;
}
