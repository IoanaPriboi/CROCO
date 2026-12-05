import type { DrawingMetricId, DrawingComparisonId } from '../contracts';

export const drawingLabels: Record<DrawingMetricId, string> = {
  strokeCount: 'Strokes', taskDurationMs: 'Task duration (ms)', initialDelayMs: 'Time to first stroke (ms)',
  contactDurationMs: 'Total contact time (ms)', betweenStrokePauseMs: 'Total between-stroke pauses (ms)',
  medianPauseMs: 'Median pause (ms)', pauseIqrMs: 'Pause IQR (ms)', pathLength: 'Observed path length (diagonals)',
  medianStrokeDurationMs: 'Median stroke duration (ms)', strokeDurationIqrMs: 'Stroke duration IQR (ms)',
  medianStrokeLength: 'Median stroke length (diagonals)', strokeLengthIqr: 'Stroke length IQR (diagonals)',
  medianStraightness: 'Median stroke straightness (0 to 1)', bboxWidth: 'Drawing width (canvas fraction)', bboxHeight: 'Drawing height (canvas fraction)',
  speedMean: 'Mean speed (diagonals/s)', speedMedian: 'Median speed (diagonals/s)', speedVariance: 'Speed variance ((diagonals/s)^2)',
  speedStdDev: 'Speed standard deviation (diagonals/s)', speedCV: 'Speed coefficient of variation', speedMAD: 'Speed MAD (diagonals/s)',
  speedIQR: 'Speed IQR (diagonals/s)', medianTurnAngleRad: 'Median turn angle (rad)', turnAngleIqrRad: 'Turn angle IQR (rad)',
  directionEntropy: 'Direction diversity (0 to 1)',
};
export const comparisonLabels: Record<DrawingComparisonId, string> = {
  startPointDistance: 'Starting-point distance (diagonals)', endPointDistance: 'Ending-point distance (diagonals)',
  strokeCountDifference: 'Difference in stroke count', pathLengthRelativeChange: 'Relative change in observed path length',
  contactTimeRelativeChange: 'Relative change in contact time', pauseMedianDifferenceMs: 'Difference in median pause (ms)',
  shapeDistance: 'Shape distance', orderedPathDistance: 'Ordered-path distance',
};
export const metricGroups: { name: string; ids: DrawingMetricId[] }[] = [
  { name: 'Timing and pauses', ids: ['taskDurationMs', 'initialDelayMs', 'contactDurationMs', 'betweenStrokePauseMs', 'medianPauseMs', 'pauseIqrMs', 'medianStrokeDurationMs', 'strokeDurationIqrMs'] },
  { name: 'Path and direction', ids: ['strokeCount', 'pathLength', 'medianStrokeLength', 'strokeLengthIqr', 'medianStraightness', 'bboxWidth', 'bboxHeight', 'medianTurnAngleRad', 'turnAngleIqrRad', 'directionEntropy'] },
  { name: 'Speed and dispersion', ids: ['speedMean', 'speedMedian', 'speedVariance', 'speedStdDev', 'speedCV', 'speedMAD', 'speedIQR'] },
];
