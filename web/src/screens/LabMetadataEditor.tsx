import { useId, useState } from 'react';
import type { DatasetLabel, DatasetSplit, LabMetadata } from '../contracts';

export function LabMetadataEditor({ value, busy, onSave }: { value: LabMetadata | null; busy: boolean; onSave: (value: LabMetadata) => void }) {
  const id = useId();
  const [group, setGroup] = useState(value?.participantGroupId ?? '');
  const [label, setLabel] = useState<DatasetLabel>(value?.label ?? 'human');
  const [split, setSplit] = useState<DatasetSplit>(value?.split ?? 'reference');
  const [audited, setAudited] = useState(value?.auditedVisualOnly === true);
  return <details className="lab-editor"><summary>Edit metadata</summary>
    <form onSubmit={event => { event.preventDefault(); if (group.trim() && (label === 'human' || audited)) onSave({ participantGroupId: group.trim(), label, split, auditedVisualOnly: label === 'human' ? null : true }); }}>
      <fieldset disabled={busy} className="lab-fields"><legend>Operator-supplied provenance</legend>
        <label htmlFor={`${id}-group`}>Participant or run group</label><input id={`${id}-group`} value={group} onChange={event => setGroup(event.target.value)} required autoComplete="off" />
        <p className="result-note">Use one pseudonymous ID for the same person across sessions. Do not invent a new person to change splits.</p>
        <label htmlFor={`${id}-label`}>Label</label><select id={`${id}-label`} value={label} onChange={event => { setLabel(event.target.value as DatasetLabel); setAudited(false); }}>
          <option value="human">Human</option><option value="agentNormal">Agent, normal</option><option value="agentInformed">Agent, informed</option>
        </select>
        <label htmlFor={`${id}-split`}>Dataset split</label><select id={`${id}-split`} value={split} onChange={event => setSplit(event.target.value as DatasetSplit)}>
          <option value="reference">Reference</option><option value="weighting">Weighting</option><option value="evaluation">Evaluation</option>
        </select>
        {label !== 'human' && <label className="lab-check"><input type="checkbox" checked={audited} onChange={event => setAudited(event.target.checked)} />I audited this run: screenshots and mouse/keyboard only, no DOM, source, accessibility tree or injected events.</label>}
        <button className="button" type="submit" disabled={!group.trim() || (label !== 'human' && !audited)}>Save metadata</button>
      </fieldset>
    </form>
  </details>;
}
