import type { Session } from '../contracts';
import { MAX_BYTES, validateSession } from './validation';

/** Pure: validates, then returns the exact JSON payload used for export. */
export function serializeSession(session: Session): string {
  return JSON.stringify(validateSession(session), null, 2);
}

export function exportFileName(session: Session): string {
  return `croco-${session.id.replace(/[^A-Za-z0-9_-]/g, '_')}.json`;
}

/** Downloads croco-<id>.json. Works for running and incomplete sessions too. */
export function exportSession(session: Session): void {
  const payload = serializeSession(session);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(session);
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Some browsers start the download asynchronously; revoke on the next task.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/** Parses and fully validates imported JSON. Never casts unchecked data to Session. */
export function parseSession(json: string): Session {
  if (typeof json !== 'string') {
    throw new Error('This file is not a valid CROCO session: expected JSON text.');
  }
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_BYTES) {
    throw new Error('This file is not a valid CROCO session: it is larger than 5 MiB.');
  }
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('This file is not a valid CROCO session: it is not valid JSON.');
  }
  return validateSession(value);
}
