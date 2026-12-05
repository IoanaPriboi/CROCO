# Optional drawing time guide: full-v2

New sessions use full-v2: tree1, tracking, tree2, text, loading. Both trees say "Draw one simple tree." and "Aim for about 30 seconds. Take more time if you need it." A quiet countdown begins only at Start drawing. After 30 seconds it becomes "Finish when you're ready." Done keeps its existing rules. The guide never ends a trial, cancels a stroke, changes validity or contributes to the score.

The new protocol is necessary because drawing instructions and a visible time cue can affect measured behavior. Do not mix full-v1 and full-v2 in calibration, weighting or evaluation. Existing protocol-based cohort checks enforce that separation. Old sessions remain readable and analysable, and keep their original protocol. Feature formulas, surface geometry, target trajectory and loading deadline are unchanged. No database migration or fitted threshold is needed.

## Recording and validation

Every full-v2 tree trialStart requires data.drawingPresentation=single-tree-soft-30s-v1 and data.guideTargetMs=30000 in addition to the existing surface dimensions. Retry starts a fresh attempt and fresh guide.

When the active UI shows the reminder, record one drawingReminder event with data.elapsedMs: the actual elapsed session-clock time since the drawing began. Its trial must be tree1 or tree2, protocol full-v2, elapsedMs >=30000, and elapsedMs must not exceed event.tMs minus trialStart.tMs. At most one reminder per attempt. It has no coordinates, strokeId or pointerType. Premature, duplicate or out-of-attempt reminders are invalid input.

The display uses elapsed time, not a count of callbacks. Browser stalls can delay the reminder; record the actual time rather than manufacturing a 30000 ms event. A hidden geometric trial is invalidated by the existing probe and its guide stops. An early Done, invalidation, Stop or unmount cannot emit a later reminder. No per-second events are stored. Missing drawingReminder means it was not recorded as shown, not proof of completion before 30 seconds or of human/AI identity.

The countdown has aria-live=off; only the final message is a polite status update. The guide reserves stable space and has no flashing, sound or urgent color. A soft guide is not a guarantee of universal accessibility or of a maximum session duration. The existing export limits still apply.
