import { useEffect, useRef, useState } from 'react';
import type { AnalysisResult, FeatureId, Session } from '../contracts';
import { analyzeSession, saveSession } from '../api/client';

const labels: Record<FeatureId, string> = {
  drawSpeedCV: 'Drawing speed variation', treeSpeedChange: 'Change in median drawing speed', trackingError: 'Pointer-to-target distance',
};
function reasonLabel(reason: string) { const text = reason.replace(/-/g, ' '); return text[0].toUpperCase() + text.slice(1); }
export function AnalysisPanel({ session, refreshKey = 0 }: { session: Session; refreshKey?: number }) {
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState('');
  const active = useRef(false);
  const saveAttempt = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; saveAttempt.current += 1; };
  }, []);
  useEffect(() => {
    let current = true;
    setAnalysis(null); setError('');
    analyzeSession(session).then(value => { if (current) setAnalysis(value); }, reason => {
      if (current) setError(reason instanceof Error ? reason.message : 'Analysis is unavailable.');
    });
    return () => { current = false; };
  }, [session, attempt, refreshKey]);
  async function save() {
    if (saveState === 'saving' || saveState === 'saved') return;
    const token = ++saveAttempt.current;
    setSaveState('saving'); setSaveError('');
    try { await saveSession(session); if (active.current && token === saveAttempt.current) setSaveState('saved'); }
    catch (reason) {
      if (active.current && token === saveAttempt.current) {
        setSaveState('error'); setSaveError(reason instanceof Error ? reason.message : 'Saving is unavailable.');
      }
    }
  }
  return <section className="analysis-panel" aria-label="Session analysis">
    <h2>Session analysis</h2>
    {!analysis && !error && <p role="status">Analyzing session...</p>}
    {error && <div><p role="status" className="result-note">Numerical analysis unavailable</p>
      <p className="error-message">{error}</p>
      <button className="button secondary" onClick={() => setAttempt(value => value + 1)}>Retry analysis</button></div>}
    {analysis && <>
      <dl className="feature-values">{(Object.keys(labels) as FeatureId[]).map(id => {
        const feature = analysis.features[id];
        return <div key={id}><dt>{labels[id]}</dt><dd>{feature.value === null
          ? <span className="result-note">{reasonLabel(feature.reason)}</span> : Number(feature.value.toPrecision(4)).toString()}
          {analysis.flags[id] !== null && <span className="feature-flag">{analysis.flags[id] ? 'Outside reference range' : 'Within reference range'}</span>}
        </dd></div>;
      })}</dl>
      <p className="result-note">{analysis.message}</p>
      {analysis.index !== null && <p className="result-note">Experimental index: {Number(analysis.index.toPrecision(4))}. This is not a probability or a human/AI verdict.</p>}
      {analysis.configVersion && <p className="result-note">Configuration: {analysis.configVersion}</p>}
    </>}
    <div className="server-save">
      <button className="button secondary" disabled={saveState === 'saving' || saveState === 'saved'} onClick={save}>
        {saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved to server' : saveState === 'error' ? 'Retry saving' : 'Save to server'}
      </button>
      {saveState === 'saved' && <p className="result-note" role="status">Saved to server.</p>}
      {saveError && <p className="error-message" role="status">{saveError}</p>}
    </div>
  </section>;
}
