import type { TrialEvent } from '../contracts';

/** Shared normalized visual surface. A1 displays one drawing; A2 adds comparison. */
export function TreeOverlay({ strokes, width = 600, height = 360 }: { strokes: TrialEvent[][]; width?: number; height?: number }) {
  return <svg className="drawing-result" role="img" aria-label="Recorded tree" viewBox={`0 0 ${width} ${height}`}>
    <title>Recorded tree</title>
    {strokes.map((stroke, index) => stroke.length === 1
      ? <circle key={index} cx={stroke[0].x! * width} cy={stroke[0].y! * height} r={1.25} fill="#1b1f24" />
      : <polyline key={index} points={stroke.map(event => `${event.x! * width},${event.y! * height}`).join(' ')}
          fill="none" stroke="#1b1f24" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />)}
  </svg>;
}
