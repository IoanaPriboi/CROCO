# Randomized tracking implementation plan

> Execute inline using superpowers:executing-plans and test-driven-development.
> Keep the current codex/ui clone and existing uncommitted collection-mode work.

**Goal:** Deliver the requested variable target path as full-v3, with working export/import and Python analysis.
**Architecture:** Seeded per-attempt waypoint generator; optional tracking mode; versioned session schema and unchanged numerical formulas.
**Tech stack:** Existing React/TypeScript/Vitest and Python/FastAPI/pytest. No dependencies.
**Spec:** contracts/random-tracking.md

## Constraints and review focus

- Preserve older protocols, local collection mode, participant files and current work.
- Do not turn QA recordings into human/agent observations. No push/deploy before review.
- Check geometry and speed bounds, different even seeds, seed zero, retries, frame-rate independence.
- Check delayed frames crossing jumps, cancellation, exact recorded/displayed positions.
- Check full-v3 markers, drawing reminders, old imports and mixed-protocol calibration rejection.
- Keep numerical analysis in Python. No new scores or probability claims.

## Task 1: Generator and controller

Files: web/src/probes/randomTarget.ts and .test.ts; tracking.ts and tracking.test.ts;
TrackingTrial.tsx; contracts/types.ts.
Interface: createRandomTarget(seed, attempt) returns jumpTimesMs, phaseAt(t), targetAt(t).

- [x] Add failing controller tests showing that random-v1 differs for equal-parity seeds and records its marker.
- [x] Run targeted Vitest tests and confirm missing behavior.
- [x] Implement generator, preserve legacy default, record actual jumps and wire component mode.
- [x] Test deterministic reproduction, bounded movement, varied jump times, retry variation and stalled frames.

## Task 2: Versioned full flow and validation

Files: contracts/session-v1.schema.json, check_contracts.py; capture/validation.ts;
screens/{session,flow,SessionFlow,Tracking,Start}; App; api/labValidation.ts;
api/app/models.py; corresponding frontend and backend tests.

- [x] Add failing full-v3 flow/export tests and Python protocol/marker/cohort tests.
- [x] Add protocol to declarations and validators, require randomized tracking metadata, retain guide.
- [x] Make full-v3 the live default and ensure Lab accepts its configurations.
- [x] Run all frontend/backend tests, contract checks and both production builds.

## Task 3: Reviewable delivery

Files: README; docs/CONTEXT.md; docs/echipa/COLECTARE-ONLINE.md;
docs/echipa/LIVRARE-PUNCT-RANDOM.md; docs/agent-protocol.md.

- [x] Run a complete real-browser QA session with exported full-v3 and identical round-trip import.
- [x] Validate that QA export through Python without saving it in the participant database.
- [x] Keep local app available, document versions and actual checks, review diff.
- [x] Report local result, remaining deployment step and scientific limits. No push yet.

## Publication authorized on 2026-12-06

Ioana requested pushing the reviewed changes and updating the existing Netlify
site. Publish the collection build only. Text remains unchanged in this delivery;
Gabi owns the separately requested font-size change. Verify the remote Git refs
and the public site's full-v3 export before reporting either publication complete.

- [x] Recheck frontend (189 tests), backend (196 tests), contracts and both builds.
- [x] Publish e560e2c to main and codex/ui; verify both remote refs.
- [x] Deploy the collection build to the existing croco-aingels Netlify site.
- [x] Verify the public five-trial flow, full-v3 export, identical import/export,
  zero API requests and zero JavaScript errors. QA files remain private in .work/.
