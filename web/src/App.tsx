import { useEffect, useRef, useState } from 'react';
import wordmark from './assets/croco-wordmark-v1.png';
import type { Recorder, Session } from './contracts';
import { Start } from './screens/Start';
import { SessionFlow } from './screens/SessionFlow';
import { Results } from './results/Results';
import { createLiveRecorder } from './screens/session';

type View = { kind: 'start' } | { kind: 'tree'; recorder: Recorder } |
  { kind: 'results'; session: Session; imported: boolean; version: number };

export default function App({ protocol = 'full-v1' }: { protocol?: 'draw-v1' | 'mvp-v1' | 'full-v1' }) {
  const [view, setView] = useState<View>({ kind: 'start' });
  const main = useRef<HTMLElement>(null);
  const version = useRef(0);
  useEffect(() => { if (view.kind !== 'start') main.current?.focus(); }, [view]);
  function start() { setView({ kind: 'tree', recorder: createLiveRecorder(protocol) }); }
  function results(session: Session, imported: boolean) {
    setView({ kind: 'results', session, imported, version: ++version.current });
  }
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <img className="wordmark" src={wordmark} width={2172} height={724} alt="CROCO" />
      <span className="preview-label">{view.kind === 'start' ? 'Prototype' : view.kind === 'tree' ? 'Session in progress' : 'Results'}</span>
    </header>
    <main id="main" ref={main} tabIndex={-1} className={view.kind === 'start' ? 'start-screen' : 'activity-screen'}>
      {view.kind === 'start' && <Start protocol={protocol} onStart={start} onImport={session => results(session, true)} />}
      {view.kind === 'tree' && <SessionFlow recorder={view.recorder} onFinish={session => results(session, false)} />}
      {view.kind === 'results' && <Results key={view.version} session={view.session} imported={view.imported}
        onNew={start} />}
    </main>
    <footer className="site-footer"><p>AI evolves. Verification adapts.</p></footer>
  </div>;
}
