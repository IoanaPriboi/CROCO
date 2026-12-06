# Behavioral index v2 implementation plan

Goal: use drawing geometry, construction, pauses and tracking in an explainable,
nonredundant experimental index on existing recordings.

Spec: `contracts/behavioral-index-v2.md`, authorized by Ioana's implementation
request. Execute in the current A integration branch; backend work is explicitly
authorized for this extension. No extra agents or capture changes.

Architecture: a versioned Python engine reuses measured drawing summaries;
operator Lab and CLI use the same engine. The frozen v1 endpoints and results
remain available. No additional dependencies or database migrations.

Alternatives considered: an unstructured sum of all metrics double counts speed;
a fitted multivariate/ML model is poorly supported by the small participant set.
Use fixed family budgets, training-only rank redundancy checks and explicit
missing-data bounds instead.

## Tasks

- [x] Add failing mathematical tests for factor extraction, pauses with one
  stroke, shape/order residual, rank ties, training-only redundancy, per-person
  weighting, family caps, incomplete input and missing-data bounds.
- [x] Implement `api/app/behavioral_features.py`, `behavioral_models.py` and
  `behavioral.py`. Freeze factor selection before viewing v2 evaluation outcomes.
- [x] Add API tests for operator auth, existing metadata, protocol/surface
  separation and unchanged legacy responses. Add the report endpoint, canonical
  TypeScript types and generated JSON schema checked against real responses.
- [x] Add CLI for existing CSV plans and unlabeled factor extraction. Verify on
  local collected exports without assigning guessed metadata or splits.
- [x] Add Lab Expanded index panel, contribution details, missing-data states and
  report export. Test requests, errors and unavailable/zero indices separately.
- [x] Run backend, frontend, build and contract checks; inspect the new Lab panel
  against a clearly synthetic QA report, separate from participant data.
- [x] Write handoff with exact Gabi commands, limitations and actual checks.

Review focus: no evaluation leakage; no missing-to-zero conversion; repeated
people do not multiply fitting influence; frozen endpoints stay compatible;
surface pooling is always explicit; private reports never enter Git.
