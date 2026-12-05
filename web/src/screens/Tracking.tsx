import { TrackingTrial } from '../probes/TrackingTrial';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';

export function Tracking(props: ProbeScreenProps) {
  return <TrialFrame {...props} trialId="tracking" title="Keep your pointer on the moving dot." caption="Follow the dot for 20 seconds">
    {bindings => <TrackingTrial {...bindings} key={bindings.attempt} trialId="tracking" />}
  </TrialFrame>;
}
