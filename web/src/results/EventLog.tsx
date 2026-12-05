import { useId, useState } from 'react';
import type { TrialEvent, TrialId } from '../contracts';

const labels: Record<TrialId, string> = { tree1: 'Tree 1', tracking: 'Tracking', tree2: 'Tree 2', text: 'Text', loading: 'Loading' };

export function EventLog({ events }: { events: TrialEvent[] }) {
  const id = useId();
  const [trial, setTrial] = useState('all');
  const filtered = trial === 'all' ? events : events.filter(event => event.trialId === trial);
  return <>
    <div className="event-filter"><label htmlFor={id}>Show events for</label><select id={id} value={trial} onChange={event => setTrial(event.target.value)}>
      <option value="all">All trials</option>{[...new Set(events.map(event => event.trialId))].map(value => <option key={value} value={value}>{labels[value]}</option>)}
    </select></div>
    <ol className="event-log">{filtered.slice(0, 200).map((event, index) =>
      <li key={index}><time>{(event.tMs / 1000).toFixed(2)} s</time> {event.trialId}, attempt {event.attempt}: {event.kind}
        {event.trialId === 'loading' && event.data?.region && <> ({String(event.data.region)}{event.x !== undefined && event.y !== undefined ? `, x ${event.x.toFixed(3)}, y ${event.y.toFixed(3)}` : ''})</>}
        {event.trialId === 'loading' && typeof event.data?.elapsedMs === 'number' && <> ({(event.data.elapsedMs / 1000).toFixed(2)} s elapsed)</>}
      </li>)}
    </ol>
    <p>{filtered.length > 200 ? `Showing the first 200 of ${filtered.length} matching events. ` : ''}Export includes all {events.length} events.</p>
  </>;
}
