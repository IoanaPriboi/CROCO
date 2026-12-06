import { useEffect, useRef, useState } from 'react';
import type { EvaluationResponse, LabSession, WeightConfig } from '../contracts';
import { ApiRequestError, evaluate, listLabSessions, recalibrate, setLabMetadata } from '../api/client';
import { WeightsTable, displayNumber, featureLabels } from '../results/WeightsTable';
import { comparisonProblem } from '../results/labComparison';
import { LabMetadataEditor } from './LabMetadataEditor';
import { BehavioralLab } from './BehavioralLab';

const message = (error: unknown) => error instanceof Error ? error.message : 'The laboratory request failed.';
export function Lab({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const [connection, setConnection] = useState<{ token: string; items: LabSession[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => () => { generation.current += 1; }, []);
  async function connect() {
    if (!draft.trim() || busy) return;
    const request = ++generation.current, token = draft.trim();
    setBusy(true); setError('');
    try { const result = await listLabSessions(token); if (generation.current === request) { setConnection({ token, items: result.items }); setDraft(''); } }
    catch (reason) { if (generation.current === request) { setError(message(reason)); setDraft(''); } }
    finally { if (generation.current === request) setBusy(false); }
  }
  function disconnect(reason = '') { generation.current += 1; setConnection(null); setDraft(''); setBusy(false); setError(reason); }
  return <section className="lab-screen" aria-labelledby="lab-title">
    <div className="screen-heading"><div><p className="screen-caption">Operator workspace</p><h1 id="lab-title">CROCO Lab</h1></div><button className="button secondary" onClick={onClose}>Back to CROCO</button></div>
    {error && <p className="error-message" role="alert">{error}</p>}
    {!connection ? <form className="lab-login lab-fields" onSubmit={event => { event.preventDefault(); void connect(); }}>
      <label htmlFor="operator-token">Operator token</label><input id="operator-token" type="password" autoComplete="off" value={draft} onChange={event => setDraft(event.target.value)} disabled={busy} />
      <p className="result-note">Kept only in memory until you leave the lab. Configure CROCO_OPERATOR_TOKEN on the backend before connecting.</p>
      <button className="button" disabled={busy || !draft.trim()}>{busy ? 'Connecting...' : 'Connect'}</button>
    </form> : <Workspace token={connection.token} initialItems={connection.items} onDisconnect={disconnect} />}
  </section>;
}

function Workspace({ token, initialItems, onDisconnect }: { token: string; initialItems: LabSession[]; onDisconnect: (reason?: string) => void }) {
  const [items, setItems] = useState(initialItems);
  const [tab, setTab] = useState<'Sessions' | 'Calibration' | 'Evaluation' | 'Expanded index'>('Sessions');
  const [selected, setSelected] = useState<string[]>([]);
  const [configs, setConfigs] = useState<WeightConfig[]>([]);
  const [baselineVersion, setBaselineVersion] = useState('');
  const [configVersion, setConfigVersion] = useState('');
  const [evaluationVersion, setEvaluationVersion] = useState('');
  const [evaluations, setEvaluations] = useState<EvaluationResponse[]>([]);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const active = useRef(false), working = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function run<T>(label: string, operation: () => Promise<T>, apply: (result: T) => void) {
    if (working.current) return;
    working.current = true; setBusy(label); setError(''); setNotice('');
    try { const result = await operation(); if (active.current) apply(result); }
    catch (reason) {
      if (active.current) {
        if (reason instanceof ApiRequestError && (reason.status === 401 || reason.status === 503)) onDisconnect(message(reason));
        else setError(message(reason));
      }
    } finally { working.current = false; if (active.current) setBusy(''); }
  }
  const selection = items.filter(item => selected.includes(item.session.id));
  const referenceIds = selection.filter(item => item.metadata?.split === 'reference').map(item => item.session.id);
  const weightingIds = selection.filter(item => item.metadata?.split === 'weighting' && item.metadata.label !== 'agentInformed').map(item => item.session.id);
  const informedIds = selection.filter(item => item.metadata?.split === 'weighting' && item.metadata.label === 'agentInformed').map(item => item.session.id);
  const evaluationIds = selection.filter(item => item.metadata?.split === 'evaluation').map(item => item.session.id);
  const baseline = configs.find(config => config.version === baselineVersion);
  const shown = configs.find(config => config.version === configVersion);
  const evalConfig = configs.find(config => config.version === evaluationVersion);
  const pairing = baseline && evalConfig ? comparisonProblem(baseline, evalConfig, items) : 'Create and select a baseline and an adapted configuration in this lab visit.';
  function remember(config: WeightConfig) {
    setConfigs(previous => [...previous.filter(item => item.version !== config.version), config]);
    setConfigVersion(config.version); setEvaluationVersion(config.version); setEvaluations([]);
    if (config.phase === 'baseline') setBaselineVersion(config.version);
    setNotice('Configuration saved. The backend now uses its latest compatible configuration for session analysis.');
  }
  function refresh() { void run('Loading sessions...', () => listLabSessions(token), result => {
    setItems(result.items); setSelected(previous => previous.filter(id => result.items.some(item => item.session.id === id && item.metadata)));
    setEvaluations([]); setNotice('Sessions refreshed.');
  }); }
  function check(id: string) { setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]); setEvaluations([]); }
  function evaluateVersions(versions: string[]) {
    setEvaluations([]);
    void run('Evaluating...', () => Promise.all(versions.map(configVersion => evaluate({ configVersion, sessionIds: evaluationIds }, token))), setEvaluations);
  }
  return <>
    <div className="lab-toolbar"><nav aria-label="Laboratory sections">{(['Sessions', 'Calibration', 'Evaluation', 'Expanded index'] as const).map(name => <button key={name} className="button secondary" aria-pressed={tab === name} disabled={!!busy} onClick={() => { setTab(name); setError(''); setNotice(''); }}>{name}</button>)}</nav>
      <button className="button secondary" onClick={() => onDisconnect()}>Disconnect</button></div>
    {busy && <p role="status">{busy}</p>}{error && <p className="error-message" role="alert">{error}</p>}{notice && <p role="status" className="result-note">{notice}</p>}
    <p className="result-note">Selected: {referenceIds.length} reference, {weightingIds.length} human/normal weighting, {informedIds.length} informed weighting, {evaluationIds.length} evaluation.</p>
    {tab === 'Expanded index' && <BehavioralLab token={token} sessionIds={selected} onDisconnect={onDisconnect} />}
    {tab === 'Sessions' && <section><div className="screen-heading"><h2>Saved sessions</h2><button className="button secondary" disabled={!!busy} onClick={refresh}>Refresh sessions</button></div>
      <p className="result-note">Assign labels and splits, then select sessions for calibration or evaluation. Labels come from your audit, not the filename.</p>
      {items.length === 0 && <p className="empty-result">No saved sessions. Complete a session and choose Save to server on the results screen.</p>}
      {items.length > 0 && <div className="lab-actions"><button className="button secondary" disabled={!!busy} onClick={() => { setSelected(items.filter(item => item.metadata && !item.session.id.startsWith('synthetic-')).map(item => item.session.id)); setEvaluations([]); }}>Select labeled sessions</button>
        <button className="button secondary" disabled={!!busy} onClick={() => { setSelected([]); setEvaluations([]); }}>Clear selection</button></div>}
      <ul className="lab-sessions">{items.map(item => <li key={item.session.id}>
        <label className="lab-check"><input type="checkbox" aria-label={`Select ${item.session.id}`} checked={selected.includes(item.session.id)} disabled={!!busy || !item.metadata || item.session.id.startsWith('synthetic-')} onChange={() => check(item.session.id)} /><span className="lab-id">{item.session.id}</span></label>
        <p className="result-note">{item.session.protocolId}, {item.session.inputMode}, {item.session.status}. {item.metadata ? `${item.metadata.label}, ${item.metadata.split}, ${item.metadata.participantGroupId}` : 'Unlabeled'}</p>
        {item.session.id.startsWith('synthetic-') && <p className="result-note">Synthetic development fixture. Excluded from calibration and evaluation.</p>}
        <LabMetadataEditor key={JSON.stringify(item.metadata)} value={item.metadata} busy={!!busy} onSave={metadata => { void run('Saving metadata...', () => setLabMetadata(item.session.id, metadata, token), updated => {
          setItems(previous => previous.map(value => value.session.id === updated.session.id ? updated : value)); setEvaluations([]); setNotice('Metadata saved.');
        }); }} />
      </li>)}</ul>
    </section>}
    {tab === 'Calibration' && <section><h2>Reference and weights</h2>
      <p className="notice">Creating a configuration saves it and makes it the latest for matching session analysis. Evaluation sessions are never used for fitting.</p>
      <details className="lab-sources"><summary>Required data and separation</summary><p>At least two different people in each of reference, weighting and evaluation, with no person shared between them: at least six people in total. Weighting and evaluation also need two normal-agent runs each; adapted comparisons need two informed-agent runs in each.</p><p>Use matching protocol, input type and surface dimensions. Incomplete or unusable recordings are not evidence of a bot. With insufficient data, calibration stays unavailable.</p></details>
      <div className="lab-actions"><button className="button" disabled={!!busy} onClick={() => { void run('Creating baseline...', () => recalibrate({ phase: 'baseline', referenceIds, weightingIds }, token), remember); }}>Create baseline</button></div>
      <div className="lab-fields"><label htmlFor="baseline-version">Baseline for adaptation and comparison</label><select id="baseline-version" value={baselineVersion} disabled={!!busy} onChange={event => { setBaselineVersion(event.target.value); setEvaluations([]); }}>
        <option value="">Choose a baseline</option>{configs.filter(config => config.phase === 'baseline').map(config => <option key={config.version}>{config.version}</option>)}</select></div>
      <p className="result-note">Adaptation keeps this baseline's reference and human/normal weighting sessions. It adds the selected informed-agent weighting sessions.</p>
      <button className="button" disabled={!!busy || !baseline} onClick={() => { if (baseline) void run('Creating adapted configuration...', () => recalibrate({ phase: 'adapted', referenceIds: baseline.rules.referenceSessionIds, weightingIds: [...baseline.weightingSessionIds, ...informedIds] }, token), remember); }}>Create adapted</button>
      {configs.length > 0 && <div className="lab-config"><label htmlFor="shown-config">Configuration details</label><select id="shown-config" value={configVersion} onChange={event => setConfigVersion(event.target.value)}>{configs.map(config => <option key={config.version}>{config.version}</option>)}</select>{shown && <WeightsTable config={shown} />}</div>}
      <p className="result-note">Only configurations created during this lab visit are listed. They remain saved on the backend after you leave; the current API does not provide a configuration list.</p>
    </section>}
    {tab === 'Evaluation' && <section><h2>Held-out evaluation</h2>
      <p className="result-note">Select evaluation sessions on the Sessions tab. Freeze configurations before viewing results; do not tune them using this evaluation set.</p>
      <div className="lab-fields"><label htmlFor="evaluation-version">Evaluation version</label><input id="evaluation-version" list="lab-versions" value={evaluationVersion} disabled={!!busy} onChange={event => { setEvaluationVersion(event.target.value); setEvaluations([]); }} />
        <datalist id="lab-versions">{configs.map(config => <option key={config.version} value={config.version} />)}</datalist></div>
      <div className="lab-actions"><button className="button" disabled={!!busy || !evaluationVersion.trim() || !evaluationIds.length} onClick={() => evaluateVersions([evaluationVersion.trim()])}>Evaluate selection</button>
        <button className="button secondary" disabled={!!busy || !!pairing || !evaluationIds.length} onClick={() => { if (baseline && evalConfig && !pairing) evaluateVersions([baseline.version, evalConfig.version]); }}>Compare baseline and adapted</button></div>
      <p className="result-note">{pairing ?? `Both versions will use the same ${evaluationIds.length} selected evaluation sessions. Baseline: ${baseline?.version}.`}</p>
      {evaluations.length > 0 && <p className="result-note">Scroll tables horizontally on smaller screens to see all results.</p>}
      {evaluations.map(result => <section key={result.configVersion} className="lab-evaluation"><h3>Evaluation results</h3><p className="lab-id">{result.configVersion}</p>
        <div className="lab-table-scroll" tabIndex={0} role="region" aria-label={`Results for ${result.configVersion}`}><table className="lab-table"><caption>Individual results from Python. The index is not a probability or a human/AI verdict.</caption>
          <thead><tr><th>Session</th><th>Operator label</th><th>Experimental index</th><th>Details</th></tr></thead><tbody>{result.results.map(analysis => <tr key={analysis.sessionId}>
            <th scope="row" className="lab-id">{analysis.sessionId}</th><td>{items.find(item => item.session.id === analysis.sessionId)?.metadata?.label ?? 'Unavailable'}</td><td>{displayNumber(analysis.index)}</td>
            <td><p>{analysis.message}</p><details><summary>Indicator values</summary>{(Object.keys(featureLabels) as (keyof typeof featureLabels)[]).map(id => <p key={id}>{featureLabels[id]}: {displayNumber(analysis.features[id].value)}{analysis.features[id].reason ? ` (${analysis.features[id].reason})` : ''}. {analysis.flags[id] === null ? 'No flag available.' : analysis.flags[id] ? 'Outside reference range.' : 'Within reference range.'}</p>)}</details></td>
          </tr>)}</tbody></table></div>
      </section>)}
    </section>}
  </>;
}
