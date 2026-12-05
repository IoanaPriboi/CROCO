import { useId, useState } from 'react';
import type { TrialEvent, TrialId } from '../contracts';

const labels: Record<TrialId, string> = { tree1: 'Tree 1', tracking: 'Tracking', tree2: 'Tree 2', text: 'Text', loading: 'Loading' };

export function EventLog({ events }: { events: TrialEvent[] }) {
  const id = useId();
  const [trial, setTrial] = useState('all');
  const [stream, setStream] = useState('all');
  const filtered = events.filter(event => (trial === 'all' || event.trialId === trial)
    && (stream === 'all' || (stream === 'cursor' ? event.kind === 'cursorSample' : event.kind !== 'cursorSample')));
  return <>
    <div className="event-filter"><label htmlFor={id}>Show events for</label><select id={id} value={trial} onChange={event => setTrial(event.target.value)}>
      <option value="all">All trials</option>{[...new Set(events.map(event => event.trialId))].map(value => <option key={value} value={value}>{labels[value]}</option>)}
    </select></div>
    <div className="event-filter"><label htmlFor={`${id}-stream`}>Event stream</label><select id={`${id}-stream`} value={stream} onChange={event => setStream(event.target.value)}>
      <option value="all">All events</option><option value="probes">Probe events</option><option value="cursor">Cursor samples</option>
    </select></div>
    <ol className="event-log">{filtered.slice(0, 200).map((event, index) =>
      <li key={index}><time>{(event.tMs / 1000).toFixed(2)} s</time> {event.trialId}, attempt {event.attempt}: {event.kind}
        {event.kind === 'cursorSample' && <> ({event.data?.known === true && event.x !== undefined && event.y !== undefined
          ? `viewport x ${event.x.toFixed(3)}, y ${event.y.toFixed(3)}, ${String(event.data.source)}, buttons ${String(event.data.buttons)}`
          : `position unknown: ${String(event.data?.reason)}`})</>}
        {event.trialId === 'loading' && event.data?.region && <> ({String(event.data.region)}{event.x !== undefined && event.y !== undefined ? `, x ${event.x.toFixed(3)}, y ${event.y.toFixed(3)}` : ''})</>}
        {event.trialId === 'loading' && typeof event.data?.elapsedMs === 'number' && <> ({(event.data.elapsedMs / 1000).toFixed(2)} s elapsed)</>}
        {event.kind === 'drawingReminder' && typeof event.data?.elapsedMs === 'number' && <> (optional guide shown after {(event.data.elapsedMs / 1000).toFixed(2)} s)</>}
        {event.trialId === 'text' && event.data?.displayCapture === 'text-viewport-v1' && <> (display: {String(event.data.viewportWidth)} x {String(event.data.viewportHeight)} CSS px;
          {' '}pixel ratio {event.data.pixelRatio === null ? 'unavailable' : String(event.data.pixelRatio)};
          {' '}pinch scale {event.data.visualScale === null ? 'unavailable' : String(event.data.visualScale)})</>}
      </li>)}
    </ol>
    <p>{filtered.length > 200 ? `Showing the first 200 of ${filtered.length} matching events. ` : ''}Export includes all {events.length} events.</p>
  </>;
}
