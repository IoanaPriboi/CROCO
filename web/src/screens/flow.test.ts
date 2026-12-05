import { describe, expect, it } from 'vitest';
import type { ProtocolId, TrialId } from '../contracts';
import { nextTrial, trialsForProtocol } from './flow';

const sequences: [ProtocolId, TrialId[]][] = [
  ['draw-v1', ['tree1']],
  ['mvp-v1', ['tree1', 'tracking', 'tree2']],
  ['full-v1', ['tree1', 'tracking', 'tree2', 'text', 'loading']],
  ['full-v2', ['tree1', 'tracking', 'tree2', 'text', 'loading']],
  ['full-v3', ['tree1', 'tracking', 'tree2', 'text', 'loading']],
  ['full-gaze-v1', ['tree1', 'tracking', 'tree2', 'text', 'loading']],
];

describe.each(sequences)('%s flow', (protocol, expected) => {
  it('uses the required trial order', () => {
    expect(trialsForProtocol(protocol)).toEqual(expected);
  });

  it('advances valid attempts and finishes only after the last trial', () => {
    expected.forEach((trial, index) => {
      expect(nextTrial(protocol, trial, { valid: true, reason: null }))
        .toBe(expected[index + 1] ?? 'results');
    });
  });

  it('keeps every invalid attempt on the same trial, including the last one', () => {
    expected.forEach((trial) => {
      expect(nextTrial(protocol, trial, { valid: false, reason: 'tab-hidden' })).toBe(trial);
    });
  });
});

it('does not expose mutable shared protocol state', () => {
  trialsForProtocol('mvp-v1').pop();
  expect(trialsForProtocol('mvp-v1')).toEqual(['tree1', 'tracking', 'tree2']);
});

it.each([true, false])('rejects an incompatible current trial, valid=%s', (valid) => {
  expect(() => nextTrial('draw-v1', 'tracking', { valid, reason: valid ? null : 'stopped' }))
    .toThrow('does not belong');
});

it('rejects unknown protocols at the runtime boundary', () => {
  expect(() => trialsForProtocol('unknown' as ProtocolId)).toThrow('Unknown protocol');
});
