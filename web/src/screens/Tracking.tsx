import { TrackingTrial } from '../probes/TrackingTrial';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';

export function Tracking({ randomized = false, ...props }: ProbeScreenProps & { randomized?: boolean }) {
  return <TrialFrame {...props} trialId="tracking" title="Keep your pointer on the moving dot." caption="Follow the dot for 20 seconds">
    {bindings => <TrackingTrial {...bindings} key={bindings.attempt} trialId="tracking" targetMode={randomized ? 'random-v1' : 'legacy-v1'} />}
  </TrialFrame>;
}
