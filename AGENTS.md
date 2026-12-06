# CROCO - instructions for coding assistants

## Read first

Read `README.md`, `docs/CONTEXT.md`, `docs/DEMO-18.md`, then the START file for your assigned role in `docs/echipa/`. Read `contracts/README.md` and `contracts/types.ts` before coding; C also reads `contracts/features.md`. The global plan at `docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md` is an index and schedule; the START files contain the executable steps and copy-ready prompts. The mentor milestone overrides timing, not data contracts. Do not invent missing conversation history.

The team has three people, each with an AI assistant: Ioana owns A (frontend/integration), Ana owns B (capture/probes/agent), Gabi owns C (backend/analysis). Do not automatically spawn agents or build another person's module. If the current assistant's role is not specified, ask before editing implementation files.

## Judging and writing requirements

Read `docs/CRITERII-DE-JURIZARE.md`, `docs/STIL.md` and `docs/IDENTITATE-VIZUALA.md` before implementing any role. Use the approved eye wordmark in the header and the hybrid crocodile mascot on intro/transition/results screens. Keep measurement screens quiet; do not alter trial geometry, instructions or numerical analysis for visual styling. Track all five poster criteria: prototype quality, theme relevance and UX, originality, impact, and final presentation. Each is scored 1-5; no extra weights or guaranteed maximum score are specified. The criteria document maps them to existing tasks and observable evidence. Use it as a completion checklist, not a reason to expand scope beyond the time budget. Include the supported criterion and evidence in each handoff.

Use plain, specific copy. No emoji, em/en dashes, Unicode arrows or decorative symbols in UI text. Use ordinary punctuation and meaningful functional icons with accessible names when needed. Avoid generic AI-sounding promotional copy and unverified claims. Apply the same rules to backend messages, import errors, docs and presentation copy. Preserve Romanian diacritics and necessary code/math notation. English UI only. Using AI to generate implementation code remains allowed.

## File ownership

- A: frontend scaffold/configuration/dependencies, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/contracts.ts`, `web/src/screens/`, `web/src/results/`, `web/src/api/`, `web/src/styles/`, `web/src/assets/`, `contracts/`, general project documentation and integration.
- B: `web/src/capture/`, `web/src/probes/`, `web/src/gaze/`, `docs/agent-protocol.md`, `demo/agent/`.
- C: `api/`, `demo/datasets/`, `docs/backend-runbook.md`.

Each role may update its own START file checkboxes. Do not edit outside your ownership to unblock yourself. Propose the exact interface/dependency change to its owner. A controls frontend manifests and lockfiles. C controls Python dependencies. Canonical types/schemas/fixtures already exist in `contracts/`; do not recreate or copy them independently. A creates the thin frontend type reexport and shared build/test configuration in A0. Contract changes require team coordination. The published contract takes precedence over earlier conversation proposals; report contradictions rather than guessing.

## First deliveries

- A0: scaffold, shared test/build commands, type reexport and basic flow; publish this before visual polish.
- B0/B1: recorder, validated JSON import/export and reusable DrawingCanvas. B can write pure logic before A0; run frontend checks once the scaffold is merged.
- C0/C1: strict Python models, numerical features and health/analyze on the published fixtures. No dependency on A0/B1.
- No optional gaze or lab UI before the core flow. Do not claim a blocked check passed. Use `docs/echipa/HANDOFF.md` for each delivery and a fresh assistant handover.

## Delivery order

First deliver a working tree drawing with real recording, replay and JSON export. Next add target tracking, second tree and overlay. Text/loading and server persistence follow. Adaptive weights follow real comparable data. Camera/gaze is last, timeboxed, and must not block the demo. English UI only. Keep the CROCO brand from README.

The frontend must preserve local results/export when the API is unavailable. Numerical analysis is implemented only in Python. Never substitute fixtures or random values for real results. Clearly label synthetic development fixtures and exclude them from evaluation.

## Experimental integrity and privacy

- No human probability or claim of reliable bot detection without validation.
- Missing camera, disability, slow input, abandonment or missing data never means bot. Incomplete sessions stay incomplete.
- No emotion inference or psychological interpretation of drawings. Gaze/text/loading weights are zero in the legacy MVP. Ioana authorized textKeyIntervalMs only in the exploratory operator index v3; gaze/loading stay unweighted. See contracts/behavioral-index-v3.md.
- Screen-only agent trials must use screenshots and mouse/keyboard only; no DOM, source, accessibility tree, network inspection, console or injected events. Record actual tools and limitations.
- Keep reference, weighting and held-out evaluation separate; do not tune using evaluation data.
- No cookies from other sites, browser history, raw camera recordings, API keys, tokens or personal datasets in Git. Camera requires consent and stays optional.
- Mandatory visual/motor trials are not universally accessible; document the limitation honestly.

## Git and handoff

Role A uses `frontend`. Roles B and C keep their assigned branches until a rename is coordinated with their owners. Use neutral task or module names for new branches; do not add tool names, generated-by notices or promotional signatures to project deliverables. Preserve the provenance of the agents tested in the experiment. Each person uses a separate clone; never switch branches for another role in the same working folder. A integrates reviewed changes onto `main`; no force pushes. Commit small working increments. Do not overwrite another person's uncommitted changes. Before handing off, report changed files, exported interfaces, actual checks run and remaining blockers. Run relevant build/tests when executable code exists; never claim checks passed without running them. Update your own task checkboxes only after checks pass; do not generate fake participant sessions to complete a task.
