import { useMemo, useState } from 'react';
import type { Session } from '../contracts';
import { exportSession } from '../capture/io';
import { drawingAttempt, drawingStrokes } from './drawing';
import { Replay } from './Replay';
import { TreeOverlay } from './TreeOverlay';
import { AnalysisPanel } from './AnalysisPanel';
import { EventLog } from './EventLog';
import { DrawingDetails } from './DrawingDetails';
import { FixedIndexPanel } from './FixedIndexPanel';

export function SessionPanel({ session, imported, exportLabel = 'Export session', analysisRefresh = 0, collectionOnly = false, publicDemo = false }: {
  session: Session; imported: boolean; exportLabel?: string; analysisRefresh?: number; collectionOnly?: boolean; publicDemo?: boolean;
}) {
  const [error, setError] = useState('');
  const first = useMemo(() => drawingStrokes(session, 'tree1'), [session]);
  const second = useMemo(() => drawingStrokes(session, 'tree2'), [session]);
  const firstSize = drawingAttempt(session, 'tree1').find(event => event.kind === 'trialStart')?.data;
  const secondSize = drawingAttempt(session, 'tree2').find(event => event.kind === 'trialStart')?.data;
  const both = first.length > 0 && second.length > 0;
  const equalSize = firstSize?.width === secondSize?.width && firstSize?.height === secondSize?.height;
  const overlayReady = both && equalSize;
  const [view, setView] = useState<'overlay' | 'tree1' | 'tree2'>(overlayReady ? 'overlay' : 'tree1');
  const hasSecondTrial = session.protocolId !== 'draw-v1';
  const inputLabel = !session.events.some(event => event.pointerType)
    ? (session.protocolId === 'draw-v1' ? 'No drawing input recorded' : 'No pointer input recorded') : session.inputMode;
  function download() {
    try { exportSession(session); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'This session could not be exported.'); }
  }
  return <>
    {imported && <p className="provenance">Imported session: provenance not verified.</p>}
    {session.id.startsWith('synthetic-') && <p className="notice" role="status">Synthetic development fixture</p>}
    {!collectionOnly && <FixedIndexPanel session={session} refreshKey={analysisRefresh} />}
    {hasSecondTrial && <div className="drawing-tabs" role="group" aria-label="Drawing view">
      <button className="button secondary" aria-pressed={view === 'overlay'} disabled={!overlayReady} onClick={() => setView('overlay')}>Overlay</button>
      <button className="button secondary" aria-pressed={view === 'tree1'} onClick={() => setView('tree1')}>Tree 1</button>
      <button className="button secondary" aria-pressed={view === 'tree2'} onClick={() => setView('tree2')}>Tree 2</button>
    </div>}
    {both && !equalSize && <p className="notice">The drawing areas had different sizes. View each tree separately.</p>}
    {view === 'overlay' && overlayReady ? <div className="replay">
      <TreeOverlay strokes={first} comparisonStrokes={second} width={Number(firstSize?.width)} height={Number(firstSize?.height)} />
      <div className="overlay-legend"><span><i className="tree-one-key" />Tree 1, solid green</span><span><i className="tree-two-key" />Tree 2, dashed blue</span></div>
    </div> : <Replay key={view} session={session} trialId={view === 'tree2' ? 'tree2' : 'tree1'} />}
    <div className="session-actions"><button className="button" type="button" onClick={download}>{exportLabel}</button></div>
    {error && <p role="alert" className="error-message">{error}</p>}
    <p className="result-note">{collectionOnly
      ? 'Export this session, then send the JSON file and your participant code to the organizer. Nothing is uploaded automatically.'
      : 'Export to keep a copy before closing this page.'}</p>
    {!collectionOnly && !publicDemo && <><AnalysisPanel session={session} refreshKey={analysisRefresh} />
      <DrawingDetails session={session} /></>}
    <details className="session-details">
      <summary>Session details and events</summary>
      <dl><dt>Session ID</dt><dd>{session.id}</dd><dt>Protocol</dt><dd>{session.protocolId}</dd><dt>Input</dt><dd>{inputLabel}</dd><dt>Status</dt><dd>{session.status}</dd></dl>
      <EventLog events={session.events} />
    </details>
  </>;
}
