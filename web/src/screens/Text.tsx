import { useState } from 'react';
import type { TrialProps } from '../contracts';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';
import { usePanelTrial } from './usePanelTrial';

function TextTrial(props: TrialProps & { nowMs: () => number }) {
  const [answer, setAnswer] = useState('');
  const { panel, record, finish } = usePanelTrial(props, undefined, { presentation: 'static-distorted-v3-20px' });
  return <div ref={panel} className="text-panel">
    <p className="challenge-text" aria-label="Text to copy: CROCO8">
      {'CROCO8'.split('').map((letter, index) => <span key={index} aria-hidden="true">{letter}</span>)}
    </p>
    <form onSubmit={event => { event.preventDefault(); if (answer.trim()) finish('submit', { length: answer.trim().length }); }}>
      <label htmlFor="text-answer">Your answer</label>
      <input id="text-answer" value={answer} autoComplete="off" autoCapitalize="off" spellCheck={false}
        onChange={event => {
          const value = event.target.value;
          const inputType = (event.nativeEvent as InputEvent).inputType || 'unknown';
          record('textEdit', { inputType, length: value.length, isDeletion: inputType.startsWith('delete') || value.length < answer.length });
          setAnswer(value);
        }} />
      <button className="button" type="submit" disabled={!answer.trim()}>Submit</button>
    </form>
  </div>;
}
export function Text(props: ProbeScreenProps) {
  return <TrialFrame {...props} trialId="text" title="Type what you see." caption="Text">
    {bindings => <TextTrial {...bindings} key={bindings.attempt} nowMs={props.recorder.nowMs} />}
  </TrialFrame>;
}
