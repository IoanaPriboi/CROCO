import Ajv2020 from 'ajv/dist/2020';
import schema from '../../../contracts/analysis-v1.schema.json';
import type { AnalysisResult, SaveResponse, Session } from '../contracts';
import { serializeSession } from '../capture/io';

const validateAnalysis = new Ajv2020({ strict: false, strictNumbers: true }).compile<AnalysisResult>(schema);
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
async function request(path: string, method: 'POST' | 'PUT', session: Session): Promise<unknown> {
  const body = serializeSession(session);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal });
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
  const data = await request('/api/analyze', 'POST', session);
  if (!validateAnalysis(data) || data.sessionId !== session.id) throw new ApiRequestError('The server returned an invalid response for this session.');
  return data;
}
export async function saveSession(session: Session): Promise<SaveResponse> {
  const data = await request(`/api/sessions/${encodeURIComponent(session.id)}`, 'PUT', session);
  if (!data || typeof data !== 'object' || Object.keys(data).length !== 2 || !('id' in data) || data.id !== session.id || !('saved' in data) || data.saved !== true) {
    throw new ApiRequestError('The server returned an invalid response for this session.');
  }
  return { id: session.id, saved: true };
}
