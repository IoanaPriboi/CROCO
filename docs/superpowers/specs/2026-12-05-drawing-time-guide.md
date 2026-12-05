# Drawing time guide

Ioana approved implementation and publication of the conversational design: a 30-second guide, not a deadline. Use the same instruction for both trees: "Draw one simple tree." and "Aim for about 30 seconds. Take more time if you need it."

The countdown starts at Start drawing, never at page load. Done remains available under its existing drawing rules. At 30 seconds show "Finish when you're ready." without ending the trial, cancelling a stroke, marking failure or changing weights. No urgent colors, flashing, sounds or per-second screen-reader announcements. Retry resets the guide; stopping or leaving the trial cleans it up. Reserve stable space so the reminder does not move the canvas.

Approaches discussed: mandatory 30-second cutoff (not selected: interrupts drawing and adds an accessibility barrier), or an optional time guide (selected). The guide encourages a concise drawing but cannot enforce one tree or a maximum duration.

Use full-v2 for new full sessions because drawing instructions change. Preserve old protocols and exports. The existing protocol-based calibration separation prevents pooling full-v1/full-v2. Mark tree starts with drawingPresentation=single-tree-soft-30s-v1 and guideTargetMs=30000. Record one drawingReminder with actual elapsedMs when the reminder is shown; never generate per-second telemetry or manufacture a reminder after an ended trial. It has no score weight.

Scope: A's wrapper around the existing DrawingCanvas, shared protocol/event validation and Python enum/validation compatibility. No rewritten drawing controller, geometry, feature formulas, dependencies, database migration or camera work. Publish UI/contracts/backend together and restart the local backend before collection. Existing data stays intact.
