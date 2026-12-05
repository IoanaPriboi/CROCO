import type { TrialEvent } from '../contracts';

export function TreeOverlay({ strokes, comparisonStrokes, width = 600, height = 360 }: {
  strokes: TrialEvent[][]; comparisonStrokes?: TrialEvent[][]; width?: number; height?: number;
}) {
  const label = comparisonStrokes ? 'Overlaid trees' : 'Recorded tree';
  const layers = [{ strokes, color: comparisonStrokes ? '#24613c' : '#1b1f24', dash: undefined as string | undefined },
    ...(comparisonStrokes ? [{ strokes: comparisonStrokes, color: '#2152bb', dash: '7 4' }] : [])];
  return <svg className="drawing-result" role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`}>
    <title>{label}</title>
    {layers.map((layer, layerIndex) => <g key={layerIndex} data-tree={layerIndex + 1}>
      {layer.strokes.map((stroke, index) => stroke.length === 1
        ? <circle key={index} cx={stroke[0].x! * width} cy={stroke[0].y! * height} r={1.25} fill={layer.color} />
        : <polyline key={index} points={stroke.map(event => `${event.x! * width},${event.y! * height}`).join(' ')}
            fill="none" stroke={layer.color} strokeWidth={2.5} strokeDasharray={layer.dash} strokeLinecap="round" strokeLinejoin="round" />)}
    </g>)}
  </svg>;
}
