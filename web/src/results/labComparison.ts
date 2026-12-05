import type { LabSession, WeightConfig } from '../contracts';
const sameIds = (a: string[], b: string[]) => a.length === b.length && [...a].sort().every((id, i) => id === [...b].sort()[i]);
export function comparisonProblem(baseline: WeightConfig, adapted: WeightConfig, items: LabSession[]): string | null {
  if (baseline.phase !== 'baseline' || adapted.phase !== 'adapted') return 'Choose a baseline and an adapted configuration.';
  const a = baseline.rules, b = adapted.rules;
  if (a.protocolId !== b.protocolId || a.inputMode !== b.inputMode || a.surface.width !== b.surface.width || a.surface.height !== b.surface.height
    || !sameIds(a.referenceSessionIds, b.referenceSessionIds)
    || (Object.keys(a.rules) as (keyof typeof a.rules)[]).some(id => a.rules[id].lower !== b.rules[id].lower || a.rules[id].upper !== b.rules[id].upper)) {
    return 'Comparison needs the same reference sessions, rules, protocol, input and surface.';
  }
  const labels = new Map(items.map(item => [item.session.id, item.metadata?.label]));
  if ([...baseline.weightingSessionIds, ...adapted.weightingSessionIds].some(id => !labels.has(id) || !labels.get(id))) return 'Refresh sessions to verify the weighting labels.';
  if (baseline.weightingSessionIds.some(id => labels.get(id) === 'agentInformed')
    || !sameIds(baseline.weightingSessionIds, adapted.weightingSessionIds.filter(id => labels.get(id) !== 'agentInformed'))) {
    return 'Comparison needs the same human and normal-agent weighting sessions.';
  }
  return null;
}
