import { DrawingCanvas } from '../probes/DrawingCanvas';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';

export function Tree({ trialId, ...props }: ProbeScreenProps & { trialId: 'tree1' | 'tree2' }) {
  return <TrialFrame {...props} trialId={trialId} title="Draw a tree." caption={trialId === 'tree1' ? 'Tree 1' : 'Tree 2 of 2'}>
    {bindings => <DrawingCanvas {...bindings} key={bindings.attempt} trialId={trialId} />}
  </TrialFrame>;
}
