import type { LabSession, LabMetadata, WeightConfig } from '../contracts';
import { validateSession } from '../capture/validation';

const features = ['drawSpeedCV', 'treeSpeedChange', 'trackingError'] as const;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v: unknown, names: readonly string[]): v is Record<string, unknown> => object(v) && Object.keys(v).length === names.length && names.every(k => Object.hasOwn(v, k));
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string' && x.length > 0) && new Set(v).size === v.length;
function metadata(v: unknown): v is LabMetadata {
  return keys(v, ['participantGroupId', 'label', 'split', 'auditedVisualOnly']) && typeof v.participantGroupId === 'string' && !!v.participantGroupId.trim()
    && ['reference', 'weighting', 'evaluation'].includes(v.split as string)
    && (v.label === 'human' ? v.auditedVisualOnly === null : ['agentNormal', 'agentInformed'].includes(v.label as string) && v.auditedVisualOnly === true && v.split !== 'reference');
}
export function validLabSession(v: unknown): v is LabSession {
  if (!keys(v, ['session', 'metadata']) || !(v.metadata === null || metadata(v.metadata))) return false;
  try { validateSession(v.session); return true; } catch { return false; }
}
export function validWeightConfig(v: unknown): v is WeightConfig {
  if (!keys(v, ['version', 'phase', 'rules', 'weightingSessionIds', 'weights', 'counts']) || typeof v.version !== 'string' || !v.version
    || !['baseline', 'adapted'].includes(v.phase as string) || !ids(v.weightingSessionIds)
    || !keys(v.rules, ['protocolId', 'inputMode', 'surface', 'referenceSessionIds', 'rules']) || !ids(v.rules.referenceSessionIds)
    || !['draw-v1', 'mvp-v1', 'full-v1', 'full-v2', 'full-v3', 'full-gaze-v1'].includes(v.rules.protocolId as string)
    || !['mouse', 'touch', 'pen', 'keyboard', 'mixed'].includes(v.rules.inputMode as string)
    || !keys(v.rules.surface, ['width', 'height']) || !finite(v.rules.surface.width) || v.rules.surface.width <= 0 || !finite(v.rules.surface.height) || v.rules.surface.height <= 0
    || !keys(v.rules.rules, features) || !keys(v.weights, features) || !keys(v.counts, features)) return false;
  const rules = v.rules.rules, weights = v.weights, counts = v.counts;
  return features.every(id => {
    const bound = rules[id], w = weights[id], c = counts[id];
    return keys(bound, ['lower', 'upper']) && finite(bound.lower) && finite(bound.upper) && bound.lower <= bound.upper
      && finite(w) && w >= 0 && w <= 1 / 3
      && keys(c, ['humanFlagged', 'humanValid', 'normalFlagged', 'normalValid', 'informedFlagged', 'informedValid'])
      && Object.values(c).every(x => finite(x) && Number.isInteger(x) && x >= 0)
      && (c.humanFlagged as number) <= (c.humanValid as number) && (c.normalFlagged as number) <= (c.normalValid as number) && (c.informedFlagged as number) <= (c.informedValid as number);
  });
}
