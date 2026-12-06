import { useEffect, useRef, useState } from 'react';
import type { BehavioralFactorId, BehavioralFamilyId, BehavioralPhase, BehavioralReport } from '../contracts';
import { ApiRequestError, createBehavioralReport, parseBehavioralReport } from '../api/client';
import { displayNumber } from '../results/WeightsTable';

const families: Record<BehavioralFamilyId, string> = {
  rhythm: 'Drawing rhythm', construction: 'Path construction', repetition: 'Drawing repetition', tracking: 'Target tracking', text: 'Text entry',
};
const number = displayNumber;

export function BehavioralLab({ token, sessionIds, onDisconnect }: {
  token: string; sessionIds: string[]; onDisconnect: (message?: string) => void;
}) {
  const [pool, setPool] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [report, setReport] = useState<BehavioralReport | null>(null);
  const [imported, setImported] = useState(false);
  const [phase, setPhase] = useState<BehavioralPhase>('baseline');
  const generation = useRef(0);
  const selection = sessionIds.join('|');
  useEffect(() => { generation.current++; setReport(null); setBusy(false); setError(''); return () => { generation.current++; }; }, [selection]);
  async function calculate() {
    const current = ++generation.current;
    setBusy(true); setError(''); setReport(null);
    try {
      const result = await createBehavioralReport({ sessionIds, poolSurfaces: pool }, token);
      if (current === generation.current) { setReport(result); setImported(false); }
    } catch (reason) {
      if (current === generation.current) {
        const message = reason instanceof Error ? reason.message : 'Expanded analysis failed.';
        if (reason instanceof ApiRequestError && (reason.status === 401 || reason.status === 503)) onDisconnect(message);
        else setError(message);
      }
    } finally { if (current === generation.current) setBusy(false); }
  }
  async function openReport(file: File) {
    const current = ++generation.current;
    setBusy(false); setError('');
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a report smaller than 5 MiB.');
      const result = parseBehavioralReport(JSON.parse(await file.text()));
      if (current === generation.current) { setReport(result); setImported(true); }
    } catch (reason) { if (current === generation.current) setError(reason instanceof Error ? reason.message : 'Invalid report file.'); }
  }
  function exportReport() {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `croco-${report.configVersion}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return <section aria-labelledby="behavioral-title">
    <h2 id="behavioral-title">Expanded behavioral index</h2>
    <p>Compare 11 candidate measurements from drawing, target tracking and text entry.</p>
    <p className="result-note">Exploratory reanalysis of previously inspected data. No probability, verdict or independent validation. Legacy calibration is unchanged.</p>
    <label className="lab-check"><input type="checkbox" checked={pool} disabled={busy} onChange={event => { setPool(event.target.checked); setReport(null); }} />Pool different surface sizes for exploratory analysis</label>
    <p className="result-note">Pooling cannot separate screen effects from differences between people. Select labeled reference, weighting and evaluation sessions on the Sessions tab.</p>
    <div className="lab-actions"><button className="button" disabled={busy || !sessionIds.length} onClick={() => void calculate()}>Calculate expanded index</button>
      <label className="button secondary">Open expanded report<input type="file" accept=".json,application/json" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void openReport(file); event.target.value = ''; }} /></label>
    </div>
    {busy && <p role="status">Calculating the selected recordings in Python...</p>}
    {error && <p role="alert" className="error-message">{error}</p>}
    {report && <>
      <p className="lab-id">{report.configVersion}</p>
      {imported && <p className="notice">Imported report. Provenance is not verified by opening this file.</p>}
      {report.records.some(row => row.sessionId.startsWith('synthetic-')) && <p className="notice">Synthetic development fixture. Never participant evidence.</p>}
      <p>{report.records.length} sessions. {new Set(report.records.filter(row => row.label === 'human').map(row => row.group)).size} human participants. {report.evaluation.length} evaluation sessions.</p>
      <p className="result-note">{report.poolSurfaces ? 'Surface sizes pooled for exploration.' : 'Exact surface matching.'} {report.surfaces.join(', ')}</p>
      <button className="button secondary" onClick={exportReport}>Export expanded report</button>
      <details><summary>Method and limitations</summary>{report.notes.map(note => <p key={note}>{note}</p>)}
        <p>Each retained factor has weight = max(0, agent flag rate - human flag rate) / 11. Categories organize the display only. Human means give each person equal influence. Adapted uses the mean of normal and informed agent means.</p>
      </details>
      <p className="result-note">Tables scroll horizontally on smaller screens.</p>
      <details open><summary>Factor selection</summary><div className="lab-table-scroll" tabIndex={0} role="region" aria-label="Factor selection">
        <table className="lab-table"><thead><tr><th>Factor</th><th>Family</th><th>Reference range</th><th>People / sessions</th><th>Use</th></tr></thead><tbody>
          {Object.entries(report.factors).map(([id, rule]) => <tr key={id}><th scope="row">{rule.label}</th><td>{families[rule.family]}</td>
            <td>{number(rule.lower)} to {number(rule.upper)} {rule.unit}</td><td>{rule.referencePeople} / {rule.referenceSessions}</td>
            <td>{rule.retained ? 'Retained' : rule.redundantWith ? `Represented by ${report.factors[rule.redundantWith].label}` : rule.reason}</td></tr>)}
        </tbody></table></div></details>
      <label htmlFor="expanded-phase">Configuration</label><select id="expanded-phase" value={phase} onChange={event => setPhase(event.target.value as BehavioralPhase)}><option value="baseline">Baseline</option><option value="adapted">Adapted</option></select>
      <h3>Factor weights</h3><div className="lab-table-scroll" tabIndex={0} role="region" aria-label="Factor weights"><table className="lab-table">
        <caption>Each candidate contributes at most 1/11. Excluded factors do not transfer their budget. Candidates without enough training data are explicitly disabled; zero assigned weight is not a measured zero flag rate.</caption>
        <thead><tr><th>Factor</th><th>Human rate</th><th>Normal rate</th><th>Informed rate</th><th>Weight</th><th>Samples</th></tr></thead><tbody>
          {Object.entries(report.phases[phase]).map(([id, weight]) => <tr key={id}><th scope="row">{report.factors[id as BehavioralFactorId].label}</th>
            <td>{number(weight.humanMean)}</td><td>{number(weight.normalMean)}</td><td>{number(weight.informedMean)}</td><td>{number(weight.weight)}{weight.reason && <p>{weight.reason}</p>}</td>
            <td>{weight.humanPeople} people / {weight.humanSessions} human sessions, {weight.normalRuns} normal, {weight.informedRuns} informed
              {weight.excludedIds.length > 0 && <details><summary>Excluded from this factor</summary>{weight.excludedIds.map(id => <p className="lab-id" key={id}>{id}</p>)}</details>}</td></tr>)}
        </tbody></table></div>
      <h3>Exploratory evaluation</h3><p className="result-note">Possible ranges describe missing observations. They are not confidence intervals. A zero index does not prove someone is human.</p>
      {!report.evaluation.length && <p>No evaluation sessions selected.</p>}
      {report.evaluation.map(item => {
        const record = report.records.find(row => row.sessionId === item.sessionId)!;
        const score = item.results[phase];
        return <article className="lab-evaluation" key={item.sessionId}><h4>{record.group}: {record.label}</h4><p className="lab-id">{item.sessionId}</p>
          <p>{score.index !== null ? number(score.index) : score.lowerBound !== null ? `Unavailable. Possible range: ${number(score.lowerBound)} to ${number(score.upperBound)}.` : 'Index unavailable.'}</p>
          <p className="result-note">{score.message}</p><details><summary>Explain this result</summary>
            {Object.entries(score.contributions).map(([id, family]) => <p key={id}>{report.factors[id as BehavioralFactorId].label}: score {number(family.score)}, weight {number(family.weight)}, contribution {number(family.contribution)}. {family.missing.length ? `Missing: ${family.missing.map(n => report.factors[n].label).join(', ')}.` : ''}</p>)}
            <div className="lab-table-scroll" tabIndex={0} role="region" aria-label={`Factors for ${item.sessionId}`}><table className="lab-table"><thead><tr><th>Factor</th><th>Value</th><th>Reference comparison</th></tr></thead><tbody>
              {Object.entries(record.features).map(([id, feature]) => <tr key={id}><th scope="row">{report.factors[id as BehavioralFactorId].label}</th>
                <td>{number(feature.value)} {feature.reason && `(${feature.reason})`}</td><td>{score.flags[id as BehavioralFactorId] === null ? 'Not scored' : score.flags[id as BehavioralFactorId] ? 'Outside range' : 'Within range'}</td></tr>)}
            </tbody></table></div></details></article>;
      })}
      <details><summary>Redundancy audit</summary><p>Spearman rank correlations use one median per human participant in reference and weighting. At least six paired people are required; absolute correlation of 0.90 or more triggers the fixed selection rule. This does not prove independence.</p>
        {report.correlations.map(pair => <p key={`${pair.left}-${pair.right}`}>{report.factors[pair.left].label} / {report.factors[pair.right].label}: {number(pair.rho)}, {pair.people} people.</p>)}
      </details>
      <details><summary>Input exclusions and missing measurements</summary>{report.records.map(row => <div key={row.sessionId}><p className="lab-id">{row.group}: {row.sessionId}</p>
        {row.exclusionReason && <p>{row.exclusionReason}</p>}{Object.entries(row.features).filter(([, value]) => value.reason).map(([id, value]) => <p key={id}>{report.factors[id as BehavioralFactorId].label}: {value.reason}</p>)}</div>)}</details>
    </>}
  </section>;
}
