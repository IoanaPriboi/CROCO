import { useEffect, useRef, useState } from 'react';
import type { DrawingAnalysis, DrawingComparisonId, DrawingMeasure, DrawingPoint, Session } from '../contracts';
import { analyzeDrawing, ApiRequestError } from '../api/client';
import { comparisonLabels, drawingLabels, metricGroups } from './drawingLabels';

const number = (value: number) => Number(value.toPrecision(4)).toString();
const reason = (value: string) => { const s = value.replace(/-/g, ' '); return s[0].toUpperCase() + s.slice(1); };
const xy = (p: DrawingPoint | null) => p ? `(${number(p.x)}, ${number(p.y)})` : 'Not available';
function Measure({ metric }: { metric: DrawingMeasure }) {
  return <>{metric.value === null ? <span className="result-note">{reason(metric.reason)}</span> : number(metric.value)}
    <small className="metric-count">n = {metric.sampleCount}</small></>;
}
export function DrawingDetails({ session }: { session: Session }) {
  const [report, setReport] = useState<DrawingAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1; setReport(null); setBusy(false); setError('');
    return () => { generation.current += 1; };
  }, [session]);
  async function load() {
    const attempt = ++generation.current; setBusy(true); setError('');
    try { const data = await analyzeDrawing(session); if (attempt === generation.current) setReport(data); }
    catch (e) {
      if (attempt === generation.current) setError(e instanceof ApiRequestError && e.status === 404
        ? 'Drawing analysis is not available on this server. Restart the backend with the updated code.'
        : e instanceof Error ? e.message : 'Drawing analysis is unavailable.');
    } finally { if (attempt === generation.current) setBusy(false); }
  }
  return <section className="analysis-panel drawing-details" aria-label="Drawing process">
    <h2>Drawing process</h2>
    <p className="result-note">Explore stroke order, pauses, path shape and speed dispersion. These measurements do not determine whether someone is human.</p>
    {!report && <button className="button secondary" onClick={load} disabled={busy}>{busy ? 'Analyzing drawings...' : error ? 'Retry drawing analysis' : 'Analyze drawing process'}</button>}
    {error && <p role="status" className="error-message">{error}</p>}
    {report && <>
      <details open><summary>Compare the two drawings</summary>
        <p className="result-note">Shape distance compares centered, size-normalized paths. Ordered-path distance also depends on drawing direction and sequence. Lower means closer; neither is a percentage.</p>
        <dl className="feature-values">{(Object.keys(comparisonLabels) as DrawingComparisonId[]).map(id => <div key={id}>
          <dt>{comparisonLabels[id]}</dt><dd><Measure metric={report.comparison[id]} /></dd>
        </div>)}</dl>
      </details>
      {metricGroups.map(group => <details key={group.name}><summary>{group.name}</summary>
        <div className="lab-table-scroll" tabIndex={0} role="region" aria-label={group.name}>
          <table className="lab-table drawing-table"><thead><tr><th scope="col">Measurement</th><th scope="col">Tree 1</th><th scope="col">Tree 2</th></tr></thead>
            <tbody>{group.ids.map(id => <tr key={id}><th scope="row">{drawingLabels[id]}</th>
              {(['tree1', 'tree2'] as const).map(tree => <td key={tree}><Measure metric={report.trees[tree].metrics[id]} /></td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>)}
      <details><summary>Stroke order and data quality</summary>
        <p className="result-note">Positions run from 0 to 1 across the drawing area. Times start at the beginning of each attempt. A long event gap is not proof of a pause.</p>
        {(['tree1', 'tree2'] as const).map((id, i) => {
          const tree = report.trees[id];
          return <div key={id}>
            <h3>Tree {i + 1}</h3>
            {!tree.available ? <p>{reason(tree.reason ?? 'unavailable')}</p> : <>
              <p>Start {xy(tree.startPoint)}. End {xy(tree.endPoint)}.</p>
              <p className="result-note">{tree.quality.pointCount} recorded points; {tree.quality.speedSamples} speed samples; {tree.quality.gapCount} gaps over 200 ms; {tree.quality.cancelledStrokes} cancelled strokes.</p>
              {tree.warnings.map(w => <p className="notice" key={w}>{w}</p>)}
              <div className="lab-table-scroll" tabIndex={0} role="region" aria-label={`Tree ${i + 1} stroke order`}>
                <table className="lab-table drawing-table"><thead><tr><th scope="col">Stroke</th><th scope="col">Start (x, y)</th><th scope="col">End (x, y)</th><th scope="col">Start time (ms)</th><th scope="col">Duration (ms)</th><th scope="col">Ending</th></tr></thead>
                  <tbody>{tree.strokes.slice(0, 100).map(s => <tr key={s.strokeId}><th scope="row">{s.strokeId}</th><td>{xy(s.startPoint)}</td><td>{xy(s.endPoint)}</td>
                    <td>{number(s.startMs)}</td><td>{s.durationMs === null ? 'Unknown' : number(s.durationMs)}</td><td>{s.endedBy === 'pointerUp' ? 'Released' : s.endedBy === 'pointerCancel' ? 'Cancelled' : 'Unfinished'}</td></tr>)}</tbody>
                </table>
              </div>
              {tree.strokes.length > 100 && <p>Showing the first 100 strokes. The session export contains all recorded events.</p>}
            </>}
          </div>;
        })}
      </details>
      <p className="result-note">MAD: median absolute deviation. IQR: middle 50% range. Variance describes the recorded samples. Direction diversity describes the range of directions, not human randomness. n is the number of supporting samples, strokes or drawings for that measurement.</p>
      <p className="result-note">Analysis: {report.analysisVersion}. Descriptive metrics do not change the calibrated weights.</p>
    </>}
    <p className="result-note">{session.events.some(e => e.kind === 'trialStart' && e.data?.cursorCapture === 'viewport-sampled-v1')
      ? 'Viewport cursor sampling is included in this session export, including hover and unavailable positions. It is separate from the drawing measurements.'
      : 'This recording has no viewport cursor sampling. Movements between drawing strokes cannot be reconstructed.'}</p>
  </section>;
}
