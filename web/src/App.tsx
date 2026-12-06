import { useEffect, useRef, useState } from 'react';
import wordmark from './assets/croco-wordmark-v1.png';
import type { Recorder, Session } from './contracts';
import { Start } from './screens/Start';
import { SessionFlow } from './screens/SessionFlow';
import { Results } from './results/Results';
import { createLiveRecorder } from './screens/session';
import { Lab } from './screens/Lab';

type View = { kind: 'start' } | { kind: 'tree'; recorder: Recorder } |
  { kind: 'results'; session: Session; imported: boolean; version: number };

export default function App({ protocol = 'full-v3', collectionOnly = import.meta.env.MODE === 'collection', publicDemo = import.meta.env.MODE === 'public' }: {
  protocol?: 'draw-v1' | 'mvp-v1' | 'full-v1' | 'full-v2' | 'full-v3'; collectionOnly?: boolean; publicDemo?: boolean;
}) {
  const [view, setView] = useState<View>({ kind: 'start' });
  const [labOpen, setLabOpen] = useState(false);
  const [analysisRefresh, setAnalysisRefresh] = useState(0);
  const main = useRef<HTMLElement>(null);
  const version = useRef(0);
  useEffect(() => { if (view.kind !== 'start' || labOpen) main.current?.focus(); }, [view, labOpen]);
  function start() { setView({ kind: 'tree', recorder: createLiveRecorder(protocol) }); }
  function results(session: Session, imported: boolean) {
    setView({ kind: 'results', session, imported, version: ++version.current });
  }
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <img className="wordmark" src={wordmark} width={2172} height={724} alt="CROCO" />
      <div className="header-actions"><span className="preview-label">{labOpen ? 'Laboratory' : view.kind === 'start' ? 'Prototype' : view.kind === 'tree' ? 'Session in progress' : 'Results'}</span>
        {!collectionOnly && !publicDemo && !labOpen && view.kind !== 'tree' && <button className="button secondary" onClick={() => setLabOpen(true)}>Lab</button>}</div>
    </header>
    <main id="main" ref={main} tabIndex={-1} className={labOpen ? 'activity-screen lab-main' : view.kind === 'start' ? 'start-screen' : 'activity-screen'}>
      <div hidden={labOpen}>
      {view.kind === 'start' && <Start protocol={protocol} collectionOnly={collectionOnly} publicDemo={publicDemo} onStart={start} onImport={session => results(session, true)} />}
      {view.kind === 'tree' && <SessionFlow recorder={view.recorder} onFinish={session => results(session, false)} />}
      {view.kind === 'results' && <Results key={view.version} session={view.session} imported={view.imported}
        onNew={start} analysisRefresh={analysisRefresh} collectionOnly={collectionOnly} publicDemo={publicDemo} />}
      </div>
      {labOpen && <Lab onClose={() => { setLabOpen(false); setAnalysisRefresh(value => value + 1); }} />}
    </main>
    <footer className="site-footer"><p>AI evolves. Verification adapts.</p></footer>
  </div>;
}
