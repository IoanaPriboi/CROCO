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
  return <section className="fixed-index-panel" aria-label="Your experimental index">
    <h2>Your experimental index</h2>
    {!result && !error && <p role="status">Calculating with the fixed v3 configuration...</p>}
    {error && <><p role="status">{error}</p><button className="button secondary" onClick={() => setRetry(n => n + 1)}>Retry score</button></>}
    {result && <>
      {result.score.index !== null
        ? <p className="fixed-index-number">{result.score.index.toFixed(3)}</p>
        : <p className="notice">{result.score.lowerBound !== null && result.score.upperBound !== null
          ? `Incomplete score. Possible range: ${result.score.lowerBound.toFixed(3)} to ${result.score.upperBound.toFixed(3)}.`
          : 'Score unavailable for this session.'}</p>}
      <p>Higher values mean more weighted differences from the human reference recordings. This is not a probability or a human/AI verdict.</p>
      <details><summary>About this score</summary>
        <p>{result.score.message}</p>
        <p>Fixed adapted configuration. Maximum possible index: {result.maximumIndex.toFixed(3)}. No recalibration for this session.</p>
        {result.score.coverage !== null && <p>Available active weight: {(100 * result.score.coverage).toFixed(1)}%.</p>}
        {result.pooledSurfaces && <p>This exploratory configuration pools screen sizes. Device and participant effects cannot be separated.</p>}
        <p className="lab-id">Configuration: {result.configVersion}</p>
      </details>
    </>}
  </section>;
}
