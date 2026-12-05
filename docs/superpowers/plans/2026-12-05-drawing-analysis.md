# Drawing analysis implementation plan

> For agentic workers: use superpowers:executing-plans inline. Ioana explicitly authorized A to modify the C backend for this extension. No automatic delegation. Review before push remains in force.

**Goal:** Describe how both trees were drawn with reproducible mathematical measures, explicit data quality and geometric comparison.

**Architecture:** Add a read-only POST /api/drawing-analysis returning drawing-details-v1. Preserve the probes and the existing three-feature calibration. Python computes all measures; expandable results sections fetch and render the report. An older backend returns an actionable unavailable message. The user's follow-up adds a separate cursorSample event channel, with explicit observed/held/unknown data.

**Tech stack:** Existing Python stdlib/FastAPI/Pydantic, React/TypeScript/Ajv. No additional dependencies.

**Spec:** contracts/drawing-analysis.md.

## Constraints and decisions

- The user authorized implementation here, including Python. Add descriptive measures first, as discussed; classification utility is not assumed.
- Preserve raw sessions and laboratory metadata. No migrations, fabricated participants, or evaluation-driven feature selection.
- Alternatives considered: replace the three-feature classifier now (rejected: unvalidated feature selection and incompatible configs); frontend-only calculation (rejected: two numerical implementations); additive Python report (selected: auditable and backward compatible).
- No changes to stimuli, dimensions, trial timers or challenge instructions. Add passive viewport sampling at a nominal 20 Hz, real timestamps, unknown boundaries and a privacy disclosure. Ana's validator needs the shared timestamp invariant; no changes to probe logic.
- All statistics describe observed records. Old missing hover paths, pressure, semantic tree parts, emotions and intentions cannot be inferred.
- No automatic commits or pushes before verification and review. Tests use isolated data; browser QA never becomes an agent run.

## Review focus

- Invalid final attempt must not reuse a previous valid tree (numerical tests).
- Pauses, cancellations, duplicate times and gaps must not create artificial connecting lines or accelerations (numerical tests).
- Shape comparison must distinguish geometry from stroke order, placement and scale (analytic invariance tests).
- Sparse/degenerate recordings and very long paths must return bounded, finite output or explicit missing reasons (numerical/schema tests).
- Optional endpoint failure or an old-session response must not break export, saving or replace another session's report (UI tests).

## Tasks

- [x] Define shared types, JSON Schema and formulas in contracts/drawing-analysis.md. Separate descriptive IDs from calibrated FeatureId.
- [x] Add failing tests in api/tests/test_drawing_analysis.py for straight lines, quantiles/MAD, pauses, reversed paths, translation/scale, missing attempts, gaps and endpoint isolation.
- [x] Implement api/app/drawing_math.py (geometry/statistics), drawing_analysis.py (report), drawing_models.py (strict wire model), and expose the endpoint through main.py.
- [x] Validate the response schema and old API compatibility; generate a labeled synthetic contract example, never participant data.
- [x] Implement typed API access and web/src/results/DrawingDetails.tsx with timing/geometry/dispersion/stroke-order details and honest quality messages. Rename the ambiguous speed label.
- [x] Implement viewport cursor capture and shared validation; verify hover, touch release, unknown positions, real timestamps and export/import. Document the additive capture marker and retain the original classifier inputs.
- [x] Verify missing-endpoint, wrong-session and schema errors; run frontend tests/build, backend tests and contracts.
- [x] Verify the real endpoint and desktop/mobile UI on isolated ports/database. Inspect existing recordings read-only for mathematical sanity without fitting thresholds.
- [x] Update team handoff with formulas, checks, scientific limitations and backend restart instructions. Ioana subsequently authorized publication after the data audit; native zoom verification was explicitly cancelled.
