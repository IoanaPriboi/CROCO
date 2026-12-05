import { useState } from 'react';
import type { TrialProps } from '../contracts';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';
import { usePanelTrial } from './usePanelTrial';
import { textCodeFor, textFontSizesFor } from './textCode';

function TextTrial(props: TrialProps & { nowMs: () => number }) {
  const [answer, setAnswer] = useState('');
  const code = textCodeFor(props.challengeSeed);
  const sizes = textFontSizesFor(props.challengeSeed);
  const { panel, record, finish } = usePanelTrial(props, undefined, { presentation: 'static-distorted-v5-6to8px-seeded' });
  return <div ref={panel} className="text-panel">
    <p className="challenge-text" aria-label={`Text to copy: ${code}`}>
      {code.split('').map((letter, index) => <span key={index} aria-hidden="true" style={{ fontSize: sizes[index] }}>{letter}</span>)}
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
