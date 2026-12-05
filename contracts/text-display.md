# Text presentation and display observation

The requested smaller presentation is `static-distorted-v3-20px`: six static distorted characters, 20 CSS px, no animation, no zoom restrictions. Previous v2 was 32 CSS px. This is a separate text stimulus; compare reactions only within the same presentation version. Existing drawing/tracking geometry and the three calibrated features are unchanged. Text still has zero score weight.

Text `trialStart` and subsequent `resize` events carry `displayCapture: "text-viewport-v1"` and raw scalar observations:

- `viewportWidth`, `viewportHeight`: layout viewport in CSS px.
- `pixelRatio`: window.devicePixelRatio, or null when unavailable/invalid. This combines display scaling and browser page zoom; it is not an absolute zoom percentage.
- `visualScale`: VisualViewport.scale, the browser-reported pinch scale. Null means missing or inactive, not no zoom.
- `visualWidth`, `visualHeight`, `visualOffsetX`, `visualOffsetY`: visual viewport dimensions and offsets, or null.
- `textFontSizeCssPx`: computed CSS font size if available. Browser magnification need not change this value.

`resize` retains mandatory `width/height` for the text panel and adds `displayTrigger`: `panel-resize`, `window-resize`, `visual-resize`, `visual-scroll`, or `resolution-change`. These name notification sources, not user intentions. An initial snapshot is necessary to distinguish a pre-existing display setting from a later change. Identical notifications do not create duplicate state snapshots. All records use the session clock; no events are added after trialEnd. The additional fields are allowed by the existing scalar-data contract and round-trip through import/export and the server without a new event enum.

The operator can inspect these values under Session details and events, Show events for: Text, Event stream: Probe events. No zoom/no-zoom human flag is derived. Browser resize, device rotation, an on-screen keyboard, changing monitors, page zoom and pinch can affect different subsets of these values. OS magnifiers, external screenshot enlargement, some text-only resizing modes and assistive technologies may not be observable by the page. A missing change is not proof that no magnification occurred. Agents with appropriate controls can zoom too; humans may not need to.

The page must remain usable with magnification. Observing zoom does not make the visual trial universally accessible. Do not intentionally force unreadability to create a human signature, penalize magnification, or interpret use of accessibility features as either human or bot evidence. Twenty pixels is an engineering choice for this pilot, not a standardized discrimination threshold.

Sources: [MDN devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio), [MDN VisualViewport.scale](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport/scale), [W3C Understanding Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
