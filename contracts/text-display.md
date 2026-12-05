# Text presentation and display observation

The current presentation is `static-distorted-v4-5px-seeded`, agreed by the team on 2026-12-06: six static distorted characters, 5 CSS px, no animation, no zoom restrictions. The character offsets stay in px as in v3, so at 5 px the letters appear scattered between the two curves. Without zoom the code is hard to read on purpose; this tests whether people magnify, not whether they can read small text.

The code differs per session. It is derived only from `challengeSeed`: mulberry32 seeded with challengeSeed, six draws, each picking `floor(r * 24)` from the alphabet `ACDEFGHJKMNPRTUVWXY34679` (no look-alike 0/O, 1/I/L, 2/Z, 5/S, 8/B). The code is therefore reproducible from an export and is not stored as a separate field; typed characters are still never exported. Implementation: `web/src/screens/textCode.ts`. The accessible label contains the code so screen readers can read it; a client that reads the page instead of the screen can read it too. Visual-only agent runs are unaffected, but this is a stated limitation.

Earlier versions: `static-distorted-v3-20px` (fixed `CROCO8`, 20 CSS px) and v2 (fixed `CROCO8`, 32 CSS px). Each is a separate text stimulus; compare reactions only within the same presentation version. Existing drawing/tracking geometry and the three calibrated features are unchanged. Text still has zero score weight.

Text `trialStart` and subsequent `resize` events carry `displayCapture: "text-viewport-v1"` and raw scalar observations:

- `viewportWidth`, `viewportHeight`: layout viewport in CSS px.
- `pixelRatio`: window.devicePixelRatio, or null when unavailable/invalid. This combines display scaling and browser page zoom; it is not an absolute zoom percentage.
- `visualScale`: VisualViewport.scale, the browser-reported pinch scale. Null means missing or inactive, not no zoom.
- `visualWidth`, `visualHeight`, `visualOffsetX`, `visualOffsetY`: visual viewport dimensions and offsets, or null.
- `textFontSizeCssPx`: computed CSS font size if available. Browser magnification need not change this value.

`resize` retains mandatory `width/height` for the text panel and adds `displayTrigger`: `panel-resize`, `window-resize`, `visual-resize`, `visual-scroll`, or `resolution-change`. These name notification sources, not user intentions. An initial snapshot is necessary to distinguish a pre-existing display setting from a later change. Identical notifications do not create duplicate state snapshots. All records use the session clock; no events are added after trialEnd. The additional fields are allowed by the existing scalar-data contract and round-trip through import/export and the server without a new event enum.

The operator can inspect these values under Session details and events, Show events for: Text, Event stream: Probe events. No zoom/no-zoom human flag is derived. Browser resize, device rotation, an on-screen keyboard, changing monitors, page zoom and pinch can affect different subsets of these values. OS magnifiers, external screenshot enlargement, some text-only resizing modes and assistive technologies may not be observable by the page. A missing change is not proof that no magnification occurred. Agents with appropriate controls can zoom too; humans may not need to.

The page must remain usable with magnification. Observing zoom does not make the visual trial universally accessible. At 5 px the code is deliberately hard to read without magnification, so this text trial is not accessible to many people, including some with typical vision; any nonempty answer is still accepted and nobody is blocked. Do not use the small text, zoom or a wrong answer to create a human signature, penalize magnification, or interpret use of accessibility features as either human or bot evidence. Agents with zoom or screenshot enlargement can read it too. Five pixels is an engineering choice for this pilot, not a standardized discrimination threshold. Text keeps zero score weight.

Sources: [MDN devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio), [MDN VisualViewport.scale](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport/scale), [W3C Understanding Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
