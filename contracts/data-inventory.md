# Collected data and redundancy audit

This inventory describes the current implementation, not a claim that every recorded variable distinguishes humans from AI. Collection supports reconstruction, quality checks and subsequent analysis. Predictive utility requires independent data. The three calibrated features remain those in [features.md](features.md).

## Raw Session fields

| Data | Purpose | Current use |
|---|---|---|
| Random session ID, creation time, protocol/schema version, seed | Identify exports, avoid duplicate saves, identify the challenge | Storage, import and reproducibility; no classifier weight |
| Input mode, initial viewport/DPR, actual trial surface | Describe acquisition conditions and compatible cohorts | Geometric normalization and cohort checks; mouse and touchpad share the browser's mouse label |
| Trial ID, attempt, start/end, valid/reason, visibility/resize | Preserve retries, exclusions, duration and interruptions | Last-attempt selection and quality checks; failure is not a bot label |
| Tree pointer coordinates, timestamp, stroke ID/type, down/move/up/cancel | Reconstruct the path and its order, timing and pen-up boundaries | Replay, overlay, original speed features and descriptive drawing report |
| full-v2 drawing presentation, 30000 ms guide target and optional drawingReminder with actual elapsed time | Identify changed instructions and whether/when the reminder was shown | Protocol separation and stimulus context; no extra weight or per-second telemetry |
| Tracking target samples/jumps and pointer events | Record where the target actually appeared and the pointer's position | Tracking distance/coverage; target samples cannot be replaced by assumed motion during a stalled frame |
| Cursor samples on every active trial | Observe movement between strokes and around controls, with an explicit observation timeline | Raw export/event viewer; not classifier input |
| Text edit time, inputType, length, deletion flag and submit length | Describe editing and completion without retaining characters | Raw observations only; no key values or answer content |
| Text presentation, initial display state and changed states | Identify stimulus version and interpret scale/viewport changes | Raw observations only; not a human/no-zoom flag |
| Loading pointer events, region, button state/ID, close or timeout and elapsed time | Locate interactions and distinguish explicit close from deadline | Raw observations only; zero score weight |
| Gaze status = disabled | State explicitly that camera data is absent | Compatibility metadata; there are no live gaze samples or video recordings |

Operator labels, participantGroupId, split and agent audit metadata live separately from Session. They are entered in Lab, not inferred from gestures or filenames. Use pseudonymous participant IDs. Do not put participant datasets in Git.

## Overlap that is intentional

- Tree/tracking points use probe-surface coordinates. Cursor samples use viewport coordinates and include hover. Do not merge the streams into one trajectory or count the same gesture twice.
- Loading pointer events preserve region, event kind and button/identity details; the periodic cursor stream preserves a common observation timeline across trials. Use the event stream for click counts, the cursor stream for observation coverage. A down/up pair is one press/release, not two clicks. Keyboard activation can close loading without pointer events.
- Repeated `held` and `unknown` cursor states preserve actual sample times and scheduler gaps. They are not independent motion observations. `observedAtMs` separates fresh receipt from a held coordinate. A touch release now records its final position and one loss boundary, without the redundant second immediate unknown boundary.
- Per-event viewport dimensions describe the coordinate frame at that time. The initial Session viewport does not describe later resize/zoom. Panel size, layout viewport, visual viewport and DPR are different quantities even when some values happen to match.
- Display callbacks with identical state are deduplicated. A changed state is retained with its timestamp, even if a different browser notification reports it.
- A target jump includes an explicit phase marker alongside sampled positions. It is an event boundary, not a second target to score.

No additional raw streams are needed for the implemented drawing report. Python derives its summaries on demand; they are not appended to Session or stored as duplicated participant measurements. Variance, SD and CV are mathematically related; MAD/IQR may correlate too. These summaries must not all receive independent weights merely because they appear in the report. Feature selection uses reference/weighting data and is frozen before held-out evaluation.

## Limits and collection gate

Raw pointer input is sampled by the browser, not continuous physical tracking. Nominal cursor sampling is 50 ms; actual timestamps are authoritative. No observed update does not establish physical stillness. Missing or cancelled observations stay explicit. Magnification, time spent waiting and directional diversity are not validated human signatures.

Do not silently remove equal coordinates, tied timestamps, retries or cancellations from saved raw data. Their meaning is resolved by the documented preprocessing, with quality counts. Do not pool text reactions across presentation versions or treat missing cursor capture in older exports as zero motion.

The 100000-event and 5 MiB limits still apply. Keep sessions focused; long idle sessions are not guaranteed to fit. Confirm export, reimport and explicit Save for the collection setup before recruiting the first participant. Analyze alone does not save. Save/export errors must be resolved before closing the session. No quality check authorizes fabricating missing data or marking a technical test as a human/agent run.

Audit evidence: the inspected isolated full-flow QA export contained the five trials, 2697 events and 756762 bytes, including observed/held/unknown cursor states and text presentation v3. It retained no answer, key, token, cookie, image or video field. This is a technical test of one recording, not an upper bound or a participant observation. Tests additionally verify export/import, missing positions, cleanup, input-mode stability and unchanged calibrated features.

Native desktop zoom was not manually verified: Ioana explicitly cancelled that check and authorized publication after this data audit. Automated display-event tests and earlier browser scale emulation do not replace that missing manual check.
