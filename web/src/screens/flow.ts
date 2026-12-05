import type { ProtocolId, TrialId, TrialOutcome } from '../contracts';

export function trialsForProtocol(protocolId: ProtocolId): TrialId[] {
  switch (protocolId) {
    case 'draw-v1':
      return ['tree1'];
    case 'mvp-v1':
      return ['tree1', 'tracking', 'tree2'];
    case 'full-v1':
    case 'full-v2':
    case 'full-v3':
    case 'full-gaze-v1':
      return ['tree1', 'tracking', 'tree2', 'text', 'loading'];
    default:
      throw new Error(`Unknown protocol: ${String(protocolId)}`);
  }
}

export function nextTrial(
  protocolId: ProtocolId,
  current: TrialId,
  outcome: TrialOutcome,
): TrialId | 'results' {
  const trials = trialsForProtocol(protocolId);
  const index = trials.indexOf(current);
  if (index === -1) {
    throw new Error(`Trial ${current} does not belong to protocol ${protocolId}.`);
  }
  if (!outcome.valid) return current;
  return trials[index + 1] ?? 'results';
}
