import type { WeightConfig, FeatureId } from '../contracts';

export const featureLabels: Record<FeatureId, string> = {
  drawSpeedCV: 'Drawing speed variation', treeSpeedChange: 'Change in median drawing speed', trackingError: 'Pointer-to-target distance',
};
export const displayNumber = (value: number | null) => value === null ? 'Unavailable' : Number(value.toPrecision(4)).toString();
export function WeightsTable({ config }: { config: WeightConfig }) {
  return <section aria-label={`${config.phase} configuration`}>
    <h3>{config.phase === 'baseline' ? 'Baseline' : 'Adapted'} weights</h3>
    <p className="lab-id">{config.version}</p>
    <p className="result-note">{config.rules.protocolId}, {config.rules.inputMode}, {config.rules.surface.width} x {config.rules.surface.height} px</p>
    <div className="lab-table-scroll" tabIndex={0} role="region" aria-label="Weighting counts and rates">
      <table className="lab-table"><caption>Weighting data, not held-out evaluation. Rates are not probabilities of humanity.</caption>
        <thead><tr><th>Indicator</th><th>Humans flagged / valid</th><th>Normal agents flagged / valid</th><th>Informed agents flagged / valid</th><th>F</th><th>D</th><th>Weight</th></tr></thead>
        <tbody>{(Object.keys(featureLabels) as FeatureId[]).map(id => {
          const c = config.counts[id];
          const f = c.humanValid ? c.humanFlagged / c.humanValid : null;
          const normal = c.normalValid ? c.normalFlagged / c.normalValid : null;
          const informed = c.informedValid ? c.informedFlagged / c.informedValid : null;
          const d = config.phase === 'baseline' ? normal : normal === null || informed === null ? null : (normal + informed) / 2;
          return <tr key={id}><th scope="row">{featureLabels[id]}</th><td>{c.humanFlagged} / {c.humanValid}</td><td>{c.normalFlagged} / {c.normalValid}</td><td>{c.informedFlagged} / {c.informedValid}</td><td>{displayNumber(f)}</td><td>{displayNumber(d)}</td><td>{displayNumber(config.weights[id])}</td></tr>;
        })}</tbody>
      </table>
    </div>
    <details className="lab-sources"><summary>Reference rules and source sessions</summary>
      <p>Reference: {config.rules.referenceSessionIds.join(', ')}</p><p>Weighting: {config.weightingSessionIds.join(', ')}</p>
      <ul>{(Object.keys(featureLabels) as FeatureId[]).map(id => <li key={id}>{featureLabels[id]}: {displayNumber(config.rules.rules[id].lower)} to {displayNumber(config.rules.rules[id].upper)}</li>)}</ul>
    </details>
  </section>;
}
