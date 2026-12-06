import { useRef, useState } from 'react';
import type { Session } from '../contracts';
import { SessionImport } from '../screens/SessionImport';
import { SessionPanel } from './SessionPanel';

export function Results({ session, imported, onNew, analysisRefresh = 0, collectionOnly = false, publicDemo = false }: { session: Session; imported: boolean; onNew: () => void; analysisRefresh?: number; collectionOnly?: boolean; publicDemo?: boolean }) {
  const [comparison, setComparison] = useState<{ session: Session; version: number } | null>(null);
  const version = useRef(0);
  return <section className="results-screen" aria-labelledby="page-title">
    <div className="screen-heading">
      <div><p className="screen-caption">{session.status === 'complete' ? 'Session complete' : session.status === 'incomplete' ? 'Incomplete session' : 'Unfinished imported session'}</p><h1 id="page-title">Your session</h1></div>
      <button className="button secondary" type="button" onClick={onNew}>New session</button>
    </div>
    <div className="session-reports">
      <section aria-label="Current session" className="session-report">
        <SessionPanel session={session} imported={imported} analysisRefresh={analysisRefresh} collectionOnly={collectionOnly} publicDemo={publicDemo} />
      </section>
      {comparison && <section className="session-report comparison-panel" aria-labelledby="comparison-title">
        <div className="comparison-heading"><h2 id="comparison-title">Imported comparison</h2>
          <button type="button" className="button secondary" onClick={() => setComparison(null)}>Remove comparison</button></div>
        {(session.protocolId !== comparison.session.protocolId || session.inputMode !== comparison.session.inputMode) &&
          <p className="notice">Different protocol or input type. This is a visual comparison only.</p>}
        <SessionPanel key={comparison.version} session={comparison.session} imported exportLabel="Export comparison" analysisRefresh={analysisRefresh} collectionOnly={collectionOnly} publicDemo={publicDemo} />
      </section>}
    </div>
    <div className="comparison-import">
      <SessionImport label="Import comparison" onImport={value => setComparison({ session: value, version: ++version.current })} />
      <p className="result-note">Load another session alongside yours.</p>
    </div>
  </section>;
}
