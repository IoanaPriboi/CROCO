# Randomized tracking, full-v3

Requested by Ioana after reviewing the predictable full-v2 target. Only tracking changes.
The single-tree instruction, optional 30-second guide, geometry, text, loading,
recording, and Python feature formulas remain the same. full-v3 is a distinct
calibration cohort. Earlier exports retain their protocol and remain importable.

## Target algorithm: random-waypoints-v1

- Duration: 20000 ms. Target diameter: 20 CSS px. Two position jumps.
- First jump: an integer in [6000,8000] ms; second: [13000,15000] ms.
- Deterministic pseudorandom plan from the session challengeSeed and attempt number.
  New live sessions already obtain seeds through crypto.getRandomValues.
  Retries get different plans while preserving prior attempts in the export.
- Target centers stay in [0.12,0.88] on both normalized axes.
- Between jumps, choose successive random waypoints separated by 0.09-0.16
  surface diagonals, using the existing 5:3 surface aspect ratio.
- Each leg takes 1600-3200 ms. Choose 1600-2200 ms legs while more than 3200 ms
  remain, leaving at least 1600 ms for the final leg.
- Interpolate each leg with s(u)=3u^2-2u^3. Positions and velocities are continuous
  between legs. Speed is bounded by 0.15 surface diagonals/second between jumps.
- Jump destinations are 0.25-0.45 diagonals from the previous phase endpoint.
  Candidate selection is bounded; a finite deterministic grid fallback preserves
  the same bounds. These engineering limits do not establish equal empirical
  difficulty or validated accessibility.
- Plan generation happens once per attempt, independently of frame rate. The
  same seed, attempt and elapsed time reproduce the same position.
- This is a varied experimental stimulus, not a cryptographic challenge. Someone
  with source/seed access could reconstruct it; screen-only agents may still
  learn to follow it. No resistance to all bots or human classification is claimed.

## Interfaces and events

TrackingTrialProps gains optional targetMode: 'legacy-v1' | 'random-v1'. Omitted
means legacy for existing consumers. SessionFlow selects random-v1 only for full-v3.
The original targetAt and phaseAt formulas remain available for older protocols.

Every full-v3 tracking trialStart requires data.trackingPresentation=
'random-waypoints-v1', data.durationMs=20000 and data.targetDiameterPx=20.
The canonical schema rejects this random marker on older protocols.
Drawing guide requirements apply to both full-v2 and full-v3.

Only rendered frames produce targetSample. A jump is recorded on the first frame
after its scheduled boundary, with the displayed x/y, actual elapsedMs, jumpIndex
and plannedElapsedMs. No future samples or extra frames are synthesized.
Existing frame-stall, hidden-tab, resize, mouse hover and touch-contact rules apply.
The Python tracking error continues to use recorded targets, never the generator.

## Rollout

The user requested implementation here; necessary B generator/controller/validator
and C protocol declarations are included with A integration. No other module work
or participant data edits. Handoff documents the exact changes for Ana and Gabi.
Restart the backend after updating the shared schema. Rebuild and upload collection
assets only after local review. Existing public deployments do not update themselves.
Do not pool full-v2 and full-v3 or relax the existing surface compatibility rule.
