# Drawing time guide implementation plan

> Execute inline with superpowers:executing-plans. User already authorized the selected design, implementation and push; no further approval gate is needed.

**Goal:** Add a nonblocking 30-second guide to both trees and preserve comparable recordings.
**Architecture:** A-owned GuidedDrawing wraps DrawingCanvas. The session clock drives a quiet countdown, with one recorded reminder. full-v2 isolates new instructions in calibration.
**Tech stack:** Existing React/TypeScript, JSON Schema and Python/FastAPI. No dependencies.
**Spec:** ../specs/2026-12-05-drawing-time-guide.md

## Constraints and review focus

- Start only on trialStart; no cutoff or synthetic pointer release at 30 seconds.
- Preserve drawn points, Done, Stop, Retry and old protocol behavior.
- Cleanup after invalidation/unmount/StrictMode; one reminder per attempt, no late events.
- Keep canvas dimensions/position stable; timer has no per-second live announcements.
- Export/import/API round-trip full-v2; reject premature/duplicate reminders and mixed-protocol calibration.

## Task 1: Protocol and guide

Files: contracts/types.ts, session-v1.schema.json, drawing-analysis-v1.schema.json, check_contracts.py; api/app/models.py and validation.py; web/src/capture/validation.ts; web/src/api/labValidation.ts; App, screens/session, Start, flow, SessionFlow, Tree, new GuidedDrawing.tsx/test and styles/app.css. New backend tests cover protocol compatibility.

- [x] Add failing tests for idle/start/30-second crossing with an active stroke, early Done, both trees, Retry, cleanup and export/import.
- [x] Add backend tests for new protocol API acceptance, unchanged formulas, cohort isolation and invalid reminder data.
- [x] Implement the wrapper, protocol/event declarations and validation; keep the existing DrawingCanvas unchanged.
- [x] Run focused tests, then all frontend/backend tests, typecheck/build and contract checks. Final results: 174 frontend and 188 backend tests passed; typecheck/build and 10 positive/7 negative fixtures passed.

## Task 2: Delivery

- [x] Run isolated browser QA across the threshold, continue drawing, export/import and inspect desktop/mobile geometry. No participant writes. Reminder at 30004 ms, geometry stable, actual API/save on isolated database passed.
- [x] Update contracts, README, START-A and the current collection handoff; old recordings remain in their original protocol.
- [x] Verify and restart only the known local backend with a database backup, preserving operator access. Five saved sessions unchanged; the fresh operator token is only in process memory and clipboard.
- [x] Review the diff and verify local services. Publication to codex/ui and main is authorized; the resulting commit and remote refs are recorded in Git after the verification gate.

Ruling: implement in the existing codex/ui workspace used by Ioana; no parallel agent or alternate clone. The user explicitly requested the complete cross-contract change and publication here.
