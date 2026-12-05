import { DrawingCanvas } from '../probes/DrawingCanvas';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';
import { GuidedDrawing } from './GuidedDrawing';

export function Tree({ trialId, guided = false, ...props }: ProbeScreenProps & { trialId: 'tree1' | 'tree2'; guided?: boolean }) {
  return <TrialFrame {...props} trialId={trialId} title={guided ? 'Draw one simple tree.' : 'Draw a tree.'} caption={trialId === 'tree1' ? 'Tree 1' : 'Tree 2 of 2'}>
    {bindings => guided ? <GuidedDrawing {...bindings} key={bindings.attempt} trialId={trialId} nowMs={props.recorder.nowMs} />
      : <DrawingCanvas {...bindings} key={bindings.attempt} trialId={trialId} />}
  </TrialFrame>;
}
