import { useState } from 'react';
import type { Session } from '../contracts';
import { exportSession } from '../capture/io';
import { SessionImport } from '../screens/SessionImport';
import { Replay } from './Replay';

export function Results({ session, imported, onNew, onImport }: {
  session: Session; imported: boolean; onNew: () => void; onImport: (session: Session) => void;
}) {
  const [error, setError] = useState('');
  const inputLabel = session.protocolId === 'draw-v1' && !session.events.some(event => event.pointerType)
    ? 'No drawing input recorded'
    : session.inputMode;
  function download() {
    try { exportSession(session); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'This session could not be exported.'); }
  }
  return <section className="results-screen" aria-labelledby="page-title">
    <div className="screen-heading">
      <div><p className="screen-caption">{session.status === 'complete' ? 'Session complete' : session.status === 'incomplete' ? 'Incomplete session' : 'Unfinished imported session'}</p><h1 id="page-title">Your session</h1></div>
      <button className="button secondary" type="button" onClick={onNew}>New session</button>
    </div>
    {imported && <p className="provenance">Imported session: provenance not verified.</p>}
    {session.id.startsWith('synthetic-') && <p className="notice" role="status">Synthetic development fixture</p>}
    {session.protocolId !== 'draw-v1' && <p className="provenance">This viewer replays the first tree. The export preserves all trials.</p>}
    <Replay session={session} />
    <div className="session-actions">
      <button className="button" type="button" onClick={download}>Export session</button>
      <SessionImport onImport={onImport} />
    </div>
    {error && <p role="alert" className="error-message">{error}</p>}
    <p className="result-note">Export to keep a copy before closing this page.</p>
    <p className="result-note">Numerical analysis unavailable</p>
    <details className="session-details">
      <summary>Session details and events</summary>
      <dl><dt>Session ID</dt><dd>{session.id}</dd><dt>Protocol</dt><dd>{session.protocolId}</dd><dt>Input</dt><dd>{inputLabel}</dd></dl>
      <ol className="event-log">{session.events.slice(0, 200).map((event, index) =>
        <li key={index}><time>{(event.tMs / 1000).toFixed(2)} s</time> {event.trialId}, attempt {event.attempt}: {event.kind}</li>)}
      </ol>
      {session.events.length > 200 && <p>Showing the first 200 events. Export includes all {session.events.length} events.</p>}
    </details>
  </section>;
}
