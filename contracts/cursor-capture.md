# Viewport cursor capture v1

This observational channel records pointer position during every active trial, including hover between strokes. It does not change the stimuli, drawing coordinates, trial order, scoring features or calibration. Desktop mouse and touchpad both appear as mouse. No OS-wide tracking, cookies, browser history or camera data is collected.

## Recording

`trialStart.data.cursorCapture = "viewport-sampled-v1"` and `cursorSampleMs = 50` declare the channel. The browser requests a sample every 50 ms (nominally 20 Hz). Actual monotonic `tMs` is authoritative: scheduling, background throttling and stalls prevent an exact frequency. Extra samples record press/release, loss of observation and trial boundaries. Never manufacture missed ticks. Stop sampling at `trialEnd`.

Each `cursorSample` belongs to the active trial/attempt. Its `data` always contains `coordinateSpace: "viewport"`, positive `viewportWidth` and `viewportHeight` in CSS pixels. These are the visible application viewport, not physical monitor coordinates. Do not mix this channel with surface-normalized drawing/tracking points.

Two strict variants:

- Known last position: top-level `x,y` in [0,1], `data.known: true`, `source: "observed" | "held"`, `observedAtMs`, `buttons` (PointerEvent bitmask), `pointerType: "mouse" | "touch" | "pen"` inside data. `observedAtMs <= tMs` uses the session clock and describes browser receipt, not hardware acquisition time. `observed` means a new pointer event arrived since the previous sample; `held` repeats the last event position. Neither proves continuous observation or that a user was physiologically stationary.
- Unknown: no `x,y`, `data.known: false`, `source: "unknown"`, nonempty `reason`. Examples: `not-observed`, `pointer-left`, `window-blurred`, `tab-hidden`, `viewport-resized`, `touch-released`, `pointer-cancelled`, `outside-viewport`.

Cursor samples never carry `strokeId` or top-level `pointerType`. This prevents hover from changing the existing input-mode calibration stratum. Actual probe pointer events continue to determine session.inputMode. Only the primary pointer is sampled. Touch release clears the position; there is no imaginary touch hover. Pen hover is available only when the device/browser actually reports it.

Listeners are passive and do not suppress native input. Hidden tabs emit an unknown boundary when observable, then omit timer samples until visible. Resuming waits for a new pointer observation. Browser/OS freezes without a lifecycle event can only be recognized later from irregular sample timing; they are not proof of stillness. Scrolling does not turn viewport positions into document positions. A resize invalidates the last coordinate. Visual viewport resizing/panning (including pinch zoom) also invalidates it with reason `visual-viewport-changed`; a fresh pointer event is needed before coordinates become known again.

## Compatibility and interpretation

This is an additive Session v1 event kind. The protocol is unchanged because challenge behavior is unchanged. Frontend and backend must deploy the updated shared schema together; an older backend rejects the new event. Older sessions still validate, but an absent capture marker means unmeasured, not zero motion. Do not pool old and new sessions when investigating hover features or sampling coverage. The existing three calibrated features ignore cursorSample; new hover classifiers require a versioned, validated extension.

The current drawing report uses stroke events, not held viewport samples. Export/import and explicit server saving preserve the complete new channel. Results > Session details and events > Event stream > Cursor samples displays it. The raw payload distinguishes measured updates from held positions and unknown periods; it does not interpolate across missing observations.

Periodic held/unknown records retain the observation timeline and actual scheduler gaps; they are not independent movements or participants. A touch release emits its final observed position followed by one unknown boundary, without a second immediate copy of that boundary. Existing loading pointer events retain click region and button/identity metadata that the regular cursor samples do not contain. Analyze these streams separately; never concatenate them to count motion or clicks twice.

The existing limits remain 100000 events and 5 MiB. Keep hackathon trials short and check Export and Save after each recording. Sampling cannot capture every physical instant or observe a pointer outside the application. Pointer events are not trusted proof of humanity.
