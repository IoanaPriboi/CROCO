import Ajv2020 from 'ajv/dist/2020';
import schema from '../../../contracts/analysis-v1.schema.json';
import drawingSchema from '../../../contracts/drawing-analysis-v1.schema.json';
import behavioralSchema from '../../../contracts/behavioral-index-v3.schema.json';
import fixedIndexSchema from '../../../contracts/fixed-index-v3.schema.json';
import type { FixedIndexResult } from '../contracts';
import type { BehavioralReport, BehavioralRequest } from '../contracts';
import type { DrawingAnalysis } from '../contracts';
import type { AnalysisResult, SaveResponse, Session, LabMetadata, LabSession, RecalibrateRequest, WeightConfig, EvaluateRequest, EvaluationResponse } from '../contracts';
import { serializeSession } from '../capture/io';
import { validLabSession, validWeightConfig } from './labValidation';

const validateAnalysis = new Ajv2020({ strict: false, strictNumbers: true }).compile<AnalysisResult>(schema);
const validateDrawing = new Ajv2020({ strict: false, strictNumbers: true }).compile<DrawingAnalysis>(drawingSchema);
const validateBehavioral = new Ajv2020({ strict: false, strictNumbers: true }).compile<BehavioralReport>(behavioralSchema);
const validateFixedIndex = new Ajv2020({ strict: false, strictNumbers: true }).compile<FixedIndexResult>(fixedIndexSchema);
export class ApiRequestError extends Error {
  constructor(message: string, public readonly status: number | null = null) { super(message); }
}
function errorMessage(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map(item => typeof item?.msg === 'string' ? item.msg : '').filter(Boolean);
    if (messages.length) return messages.slice(0, 3).join('; ');
  }
  if (detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string') return detail.message;
  return `The server could not process this request (${status}).`;
}
async function request(path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH', body?: string, token?: string, timeoutMs = 10000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(path, { method, headers, body, signal: controller.signal });
    let data: unknown;
    try { data = await response.json(); }
    catch { throw new ApiRequestError(`The server returned an invalid response (${response.status}).`, response.status); }
    if (!response.ok) throw new ApiRequestError(errorMessage(data, response.status), response.status);
    return data;
  } catch (reason) {
    if (reason instanceof ApiRequestError) throw reason;
    throw new ApiRequestError(controller.signal.aborted ? 'The server request timed out. You can try again.' : 'The server is unavailable. You can still export your session.');
  } finally { clearTimeout(timer); }
}
export async function analyzeSession(session: Session): Promise<AnalysisResult> {
  const data = await request('/api/analyze', 'POST', serializeSession(session));
  if (!validateAnalysis(data) || data.sessionId !== session.id) throw new ApiRequestError('The server returned an invalid response for this session.');
  return data;
}
export async function analyzeDrawing(session: Session): Promise<DrawingAnalysis> {
  const data = await request('/api/drawing-analysis', 'POST', serializeSession(session));
  if (!validateDrawing(data) || data.sessionId !== session.id || data.protocolId !== session.protocolId || data.sessionStatus !== session.status
    || data.trees.tree1.trialId !== 'tree1' || data.trees.tree2.trialId !== 'tree2') {
    throw new ApiRequestError('The server returned an invalid response for this drawing analysis.');
  }
  return data;
}

const factorKeys = ['shapeDistance', 'medianPauseMs', 'medianTurnAngleRad', 'medianStraightness', 'directionEntropy', 'drawSpeedCV', 'treeSpeedChange', 'initialDelayMs', 'trackingError', 'jumpReacquireMs', 'textKeyIntervalMs'];
const exactKeys = (value: object, keys: string[]) => Object.keys(value).length === keys.length && keys.every(key => key in value);
export function parseBehavioralReport(value: unknown): BehavioralReport {
  if ((value as { analysisVersion?: string } | null)?.analysisVersion === 'behavioral-index-v2') {
    throw new ApiRequestError('This is an archived v2 report. Keep it unchanged and recalculate v3 from the original labeled sessions.');
  }
  if (!validateBehavioral(value) || !exactKeys(value.factors, factorKeys)
    || !exactKeys(value.phases, ['baseline', 'adapted'])
    || Object.values(value.phases).some(phase => !exactKeys(phase, factorKeys))
    || value.records.some(row => !exactKeys(row.features, factorKeys))
    || new Set(value.records.map(row => row.sessionId)).size !== value.records.length
    || new Set(value.evaluation.map(row => row.sessionId)).size !== value.evaluation.length
    || value.evaluation.some(row => !value.records.some(record => record.sessionId === row.sessionId && record.split === 'evaluation')
      || !exactKeys(row.results, ['baseline', 'adapted'])
      || Object.values(row.results).some(score => !exactKeys(score.flags, factorKeys) || !exactKeys(score.contributions, factorKeys)))) {
    throw new ApiRequestError('The server or file returned an invalid response for the expanded index.');
  }
  return value;
}
export async function createBehavioralReport(input: BehavioralRequest, token: string): Promise<BehavioralReport> {
  const report = parseBehavioralReport(await request('/api/lab/behavioral-report', 'POST', JSON.stringify(input), operator(token), 120000));
  if (report.poolSurfaces !== input.poolSurfaces || report.records.length !== input.sessionIds.length
    || report.records.some(row => !input.sessionIds.includes(row.sessionId))) return invalidLabResponse();
  return report;
}
export async function analyzeFixedIndex(session: Session): Promise<FixedIndexResult> {
  const origin = (import.meta.env.VITE_SCORING_API_URL ?? '').replace(/\/$/, '');
  const data = await request(`${origin}/api/analyze-v3`, 'POST', serializeSession(session), undefined, 120000);
  if (!validateFixedIndex(data) || data.sessionId !== session.id) throw new ApiRequestError('Invalid response for the fixed v3 index.');
  return data;
}
export async function saveSession(session: Session): Promise<SaveResponse> {
  const data = await request(`/api/sessions/${encodeURIComponent(session.id)}`, 'PUT', serializeSession(session));
  if (!data || typeof data !== 'object' || Object.keys(data).length !== 2 || !('id' in data) || data.id !== session.id || !('saved' in data) || data.saved !== true) {
    throw new ApiRequestError('The server returned an invalid response for this session.');
  }
  return { id: session.id, saved: true };
}

function invalidLabResponse(): never { throw new ApiRequestError('The server returned an invalid response for this laboratory request.'); }
function operator(token: string): string {
  if (!token.trim()) throw new ApiRequestError('Enter an operator token.');
  return token.trim();
}
export async function listLabSessions(token: string): Promise<{ items: LabSession[] }> {
  const data = await request('/api/lab/sessions', 'GET', undefined, operator(token));
  if (!data || typeof data !== 'object' || Object.keys(data).length !== 1 || !('items' in data) || !Array.isArray(data.items)
    || !data.items.every(validLabSession) || new Set(data.items.map(item => item.session.id)).size !== data.items.length) return invalidLabResponse();
  return { items: data.items };
}
export async function setLabMetadata(id: string, metadata: LabMetadata, token: string): Promise<LabSession> {
  const data = await request(`/api/lab/sessions/${encodeURIComponent(id)}`, 'PATCH', JSON.stringify(metadata), operator(token));
  if (!validLabSession(data) || data.session.id !== id || !data.metadata
    || (Object.keys(metadata) as (keyof LabMetadata)[]).some(key => data.metadata![key] !== metadata[key])) return invalidLabResponse();
  return data;
}
export async function recalibrate(input: RecalibrateRequest, token: string): Promise<WeightConfig> {
  const data = await request('/api/lab/recalibrate', 'POST', JSON.stringify(input), operator(token));
  if (!validWeightConfig(data) || data.phase !== input.phase
    || data.rules.referenceSessionIds.some(id => !input.referenceIds.includes(id))
    || data.weightingSessionIds.some(id => !input.weightingIds.includes(id))) return invalidLabResponse();
  return data;
}
export async function evaluate(input: EvaluateRequest, token: string): Promise<EvaluationResponse> {
  const data = await request('/api/lab/evaluate', 'POST', JSON.stringify(input), operator(token));
  if (!data || typeof data !== 'object' || Object.keys(data).length !== 2 || !('configVersion' in data) || data.configVersion !== input.configVersion
    || !('results' in data) || !Array.isArray(data.results) || data.results.length !== input.sessionIds.length
    || !data.results.every((result): result is AnalysisResult => validateAnalysis(result) && result.configVersion === input.configVersion && input.sessionIds.includes(result.sessionId))
    || new Set(data.results.map(result => result.sessionId)).size !== data.results.length) return invalidLabResponse();
  return { configVersion: input.configVersion, results: data.results };
}
