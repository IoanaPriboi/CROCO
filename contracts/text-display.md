# Text presentation and display observation

The current presentation is `static-distorted-v5-6to8px-seeded`, requested by Ioana on 2026-12-06: six static distorted characters, with two characters each at 6, 7 and 8 CSS px. There is no animation or zoom restriction. Character offsets, transforms and the two curves are unchanged. The text remains small; reactions are descriptive observations, not evidence of humanity.

Size order is reproducible: start with `[6,7,8,6,7,8]` and apply Fisher-Yates from index 5 down to 1, using mulberry32 seeded with `challengeSeed ^ 0x74657874` and `j=floor(r*(i+1))`. Sizes remain fixed while typing and on retries of the text trial. This separate random stream does not change the character code generator. The text container has a base font size of 7 CSS px; each character overrides it with its assigned size.

The code differs per session. It is derived only from `challengeSeed`: mulberry32 seeded with challengeSeed, six draws, each picking `floor(r * 24)` from the alphabet `ACDEFGHJKMNPRTUVWXY34679` (no look-alike 0/O, 1/I/L, 2/Z, 5/S, 8/B). The code is therefore reproducible from an export and is not stored as a separate field; typed characters are still never exported. Implementation: `web/src/screens/textCode.ts`. The accessible label contains the code so screen readers can read it; a client that reads the page instead of the screen can read it too. Visual-only agent runs are unaffected, but this is a stated limitation.

Earlier versions: `static-distorted-v4-5px-seeded` (seeded code, 5 CSS px), `static-distorted-v3-20px` (fixed `CROCO8`, 20 CSS px) and v2 (fixed `CROCO8`, 32 CSS px). Each is a separate text stimulus; compare reactions only within the same presentation version. Existing drawing/tracking geometry and the three calibrated features are unchanged. Text still has zero score weight.

Text `trialStart` and subsequent `resize` events carry `displayCapture: "text-viewport-v1"` and raw scalar observations:

- `viewportWidth`, `viewportHeight`: layout viewport in CSS px.
- `pixelRatio`: window.devicePixelRatio, or null when unavailable/invalid. This combines display scaling and browser page zoom; it is not an absolute zoom percentage.
- `visualScale`: VisualViewport.scale, the browser-reported pinch scale. Null means missing or inactive, not no zoom.
- `visualWidth`, `visualHeight`, `visualOffsetX`, `visualOffsetY`: visual viewport dimensions and offsets, or null.
- `textFontSizeCssPx`: computed CSS font size of the text container if available (7px in v5). Browser magnification need not change this value.
- `textCharacterFontSizesCssPx`: in v5, computed character font sizes in display order, serialized as one comma-separated scalar string (for example `6,8,7,6,8,7`). Null means unavailable, while absence in older exports means unmeasured. This records the actual computed CSS sizes, not an inference from the seed. It describes font sizes before the unchanged CSS transforms and is not an absolute rendered glyph height.

`resize` retains mandatory `width/height` for the text panel and adds `displayTrigger`: `panel-resize`, `window-resize`, `visual-resize`, `visual-scroll`, or `resolution-change`. These name notification sources, not user intentions. An initial snapshot is necessary to distinguish a pre-existing display setting from a later change. Identical notifications do not create duplicate state snapshots. All records use the session clock; no events are added after trialEnd. The additional fields are allowed by the existing scalar-data contract and round-trip through import/export and the server without a new event enum.

The operator can inspect these values under Session details and events, Show events for: Text, Event stream: Probe events. No zoom/no-zoom human flag is derived. Browser resize, device rotation, an on-screen keyboard, changing monitors, page zoom and pinch can affect different subsets of these values. OS magnifiers, external screenshot enlargement, some text-only resizing modes and assistive technologies may not be observable by the page. A missing change is not proof that no magnification occurred. Agents with appropriate controls can zoom too; humans may not need to.

The page must remain usable with magnification. Observing zoom does not make the visual trial universally accessible. At 6-8 px the text remains difficult to read for many people; any nonempty answer is accepted. Do not use the small text, zoom or a wrong answer to create a human signature, penalize magnification, or interpret use of accessibility features as either human or bot evidence. Agents with zoom or screenshot enlargement can read it too. These sizes are an engineering choice for this pilot, not a standardized discrimination threshold. Text keeps zero score weight.

Sources: [MDN devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio), [MDN VisualViewport.scale](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport/scale), [W3C Understanding Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
