import { expect, it } from 'vitest';
import type { LabSession, WeightConfig } from '../contracts';
import { comparisonProblem } from './labComparison';

const baseline: WeightConfig = { version: 'b', phase: 'baseline', rules: { protocolId: 'full-v1', inputMode: 'mouse', surface: { width: 840, height: 504 }, referenceSessionIds: ['r1', 'r2'], rules: {
  drawSpeedCV: { lower: 0, upper: 1 }, treeSpeedChange: { lower: 0, upper: 1 }, trackingError: { lower: 0, upper: 1 },
} }, weightingSessionIds: ['h1', 'n1'], weights: { drawSpeedCV: 0, treeSpeedChange: 0, trackingError: 0 }, counts: {} as WeightConfig['counts'] };
const adapted = { ...baseline, version: 'a', phase: 'adapted' as const, weightingSessionIds: ['n1', 'i1', 'h1'] };
const items = ['human', 'agentNormal', 'agentInformed'].map((label, index) => ({ session: { id: ['h1', 'n1', 'i1'][index] }, metadata: { label } })) as LabSession[];
it('allows paired evaluation only with the same reference rules and common weighting sessions', () => {
  expect(comparisonProblem(baseline, adapted, items)).toBeNull();
  expect(comparisonProblem(baseline, { ...adapted, rules: { ...adapted.rules, surface: { width: 600, height: 360 } } }, items)).toBeTruthy();
  expect(comparisonProblem(baseline, { ...adapted, weightingSessionIds: ['n1', 'i1'] }, items)).toBeTruthy();
  expect(comparisonProblem(baseline, { ...adapted, rules: { ...adapted.rules, referenceSessionIds: ['other'] } }, items)).toBeTruthy();
});
it('refuses to infer unknown weighting labels or compare changed reference bounds', () => {
  expect(comparisonProblem(baseline, adapted, [])).toBeTruthy();
  expect(comparisonProblem(baseline, { ...adapted, rules: { ...adapted.rules, rules: { ...adapted.rules.rules, trackingError: { lower: 0, upper: 2 } } } }, items)).toBeTruthy();
});
