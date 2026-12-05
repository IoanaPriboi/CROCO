# CROCO — instructions for coding assistants

## Read first

Read `README.md`, `docs/CONTEXT.md`, `docs/DEMO-18.md`, then the START file for your assigned role in `docs/echipa/`. The current detailed implementation plan is `docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md`. The mentor milestone overrides its timing, not its data contracts. Do not invent missing conversation history.

The team has three people, each with an AI assistant. Do not automatically spawn agents or build another person's module. If no role is assigned, ask which role you own before editing implementation files. Documentation setup alone does not assign a role.

## File ownership

- A: frontend scaffold/configuration/dependencies, `web/src/App.tsx`, `web/src/contracts.ts`, `web/src/screens/`, `web/src/results/`, `web/src/api/`, `web/src/styles/`, `contracts/`, root project documentation and integration.
- B: `web/src/capture/`, `web/src/probes/`, `web/src/gaze/`, `docs/agent-protocol.md`, `demo/agent/`.
- C: `api/`, `demo/datasets/`, `docs/backend-runbook.md`.

Do not edit outside your ownership to unblock yourself. Propose the exact interface/dependency change to its owner. A controls frontend manifests and lockfiles. C controls Python dependencies. Use the contracts in section 3 of the plan; A publishes the canonical schema and fixtures before integration. Contract changes require team coordination.

## Delivery order

First deliver a working tree drawing with real recording, replay and JSON export. Next add target tracking, second tree and overlay. Text/loading and server persistence follow. Adaptive weights follow real comparable data. Camera/gaze is last, timeboxed, and must not block the demo. English UI only. Keep the CROCO brand from README.

The frontend must preserve local results/export when the API is unavailable. Numerical analysis is implemented only in Python. Never substitute fixtures or random values for real results. Clearly label synthetic development fixtures and exclude them from evaluation.

## Experimental integrity and privacy

- No human probability or claim of reliable bot detection without validation.
- Missing camera, disability, slow input, abandonment or missing data never means bot. Incomplete sessions stay incomplete.
- No emotion inference or psychological interpretation of drawings. Gaze/text/loading weights are zero in this MVP.
- Screen-only agent trials must use screenshots and mouse/keyboard only; no DOM, source, accessibility tree, network inspection, console or injected events. Record actual tools and limitations.
- Keep reference, weighting and held-out evaluation separate; do not tune using evaluation data.
- No cookies from other sites, browser history, raw camera recordings, API keys, tokens or personal datasets in Git. Camera requires consent and stays optional.
- Mandatory visual/motor trials are not universally accessible; document the limitation honestly.

## Git and handoff

Use the assigned `codex/ui`, `codex/capture` or `codex/backend` branch. A integrates reviewed changes onto `main`; no force pushes. Commit small working increments. Do not overwrite another person's uncommitted changes. Before handing off, report changed files, exported interfaces, actual checks run and remaining blockers. Run relevant build/tests when executable code exists; never claim checks passed without running them.
