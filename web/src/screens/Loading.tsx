import type { TrialProps } from '../contracts';
import { TrialFrame } from './TrialFrame';
import type { ProbeScreenProps } from './TrialFrame';
import { usePanelTrial } from './usePanelTrial';

function LoadingTrial(props: TrialProps & { nowMs: () => number }) {
  const { panel, finish } = usePanelTrial(props, 12000);
  return <div ref={panel} className="loading-panel" aria-label="Loading challenge">
    <button className="button secondary loading-close" type="button" aria-label="Close" data-loading-action="close" onClick={() => finish('loadingClose')}>X</button>
    <div className="loading-circle" aria-hidden="true" />
    <p role="status">Loading...</p>
  </div>;
}
export function Loading(props: ProbeScreenProps) {
  return <TrialFrame {...props} trialId="loading" title="One moment." caption="Loading">
    {bindings => <LoadingTrial {...bindings} key={bindings.attempt} nowMs={props.recorder.nowMs} />}
  </TrialFrame>;
}
