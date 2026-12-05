import type { Session, TrialEvent } from '../contracts';

/** Only the final, valid attempt is eligible. Never reuse an earlier drawing. */
export function drawingAttempt(session: Session, trialId: 'tree1' | 'tree2'): TrialEvent[] {
  const events = session.events.filter(event => event.trialId === trialId);
  let latest = 0;
  for (const event of events) latest = Math.max(latest, event.attempt);
  const attempt = events.filter(event => event.attempt === latest);
  if (!attempt.some(event => event.kind === 'trialStart') ||
      !attempt.some(event => event.kind === 'trialEnd' && event.data?.valid === true)) return [];
  return attempt;
}

/** Visual reconstruction only. No speed, classifier or numerical features. */
export function drawingStrokes(session: Session, trialId: 'tree1' | 'tree2'): TrialEvent[][] {
  const strokes: TrialEvent[][] = [];
  let active: TrialEvent[] | null = null;
  let strokeId: number | undefined;
  for (const event of drawingAttempt(session, trialId)) {
    if (event.kind === 'pointerCancel') { active = null; continue; }
    if (event.kind === 'pointerDown') {
      active = [];
      strokes.push(active);
      strokeId = event.strokeId;
    }
    if (active && event.strokeId === strokeId && event.x !== undefined && event.y !== undefined &&
        ['pointerDown', 'pointerMove', 'pointerUp'].includes(event.kind)) active.push(event);
    if (event.kind === 'pointerUp' || event.kind === 'trialEnd') active = null;
  }
  return strokes.filter(stroke => stroke.length > 0);
}
