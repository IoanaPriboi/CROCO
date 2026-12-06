# Text display observation

User request: make the text smaller and observe whether people zoom. Implementation choice: 20 CSS px instead of 32; retain static distortion, the same answer handling and unrestricted browser zoom. Zoom is an experimental observation, not evidence that an operator is human. No scoring changes.

Follow the existing separately versioned text presentation convention: static-distorted-v3-20px. Do not pool it with static-distorted-v2 when studying text reactions. Existing geometric feature calibration is unchanged. Record text-only display snapshots as additive scalar metadata on trialStart and resize, with displayCapture=text-viewport-v1. No new event kinds, backend calculations or dependencies.

- [x] Add tests for initial viewport state, desktop viewport/DPR changes, pinch scale, duplicate callbacks, missing APIs, cleanup and export/import.
- [x] Change text size, implement display observations with real timestamps, and expose them in the text event log. Never infer zoom from resize alone or record keyboard content/shortcuts.
- [x] Document presentation/capture versions, limitations, and the difference between pinch scale, pixel ratio and actual intent.
- [x] Run frontend tests/build, shared contracts and real-browser checks for 100%/200% display, capture/export and server acceptance. Use isolated QA data.
- [x] Keep changes local until review. Ioana subsequently authorized publication after the data audit and explicitly cancelled the native zoom check. Do not claim manual zoom verification.

Sources: MDN Window.devicePixelRatio and VisualViewport.scale; W3C WCAG 2.2 Understanding Resize Text. A 20px choice and a resize test do not establish universal accessibility or predictive validity. An agent capable of keyboard/mouse actions can also zoom; a human can read without zoom or use magnification unavailable to the page.
