import { useEffect, useState } from 'react';
import type { FixedIndexResult, Session } from '../contracts';
import { analyzeFixedIndex } from '../api/client';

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
  const state = comparable ? (result.score.index === 0 ? 'within' : 'different') : 'neutral';
  const headline = state === 'within' ? 'Within the human reference range'
    : state === 'different' ? 'Differences from the human reference detected'
    : result?.maximumIndex === 0 ? 'Result unavailable' : 'Not enough data for a complete result';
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
      <p>{state === 'within' ? 'Your session matches the human reference on the indicators used. This does not confirm that someone is human.'
        : state === 'different' ? 'Some indicators fall outside the human reference ranges. People can show these differences too; this does not mean AI.'
        : 'We cannot make a complete comparison for this session. You can still view your drawings and export your data.'}</p>
      <details><summary>About this score</summary>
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
