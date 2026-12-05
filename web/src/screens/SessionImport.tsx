import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Session } from '../contracts';
import { parseSession } from '../capture/io';
import { MAX_BYTES } from '../capture/validation';

export function SessionImport({ onImport, label = 'Import session' }: { onImport: (session: Session) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  const request = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; request.current += 1; };
  }, []);
  async function load(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const token = ++request.current;
    setBusy(true); setError('');
    try {
      if (file.size > MAX_BYTES) throw new Error('Choose a session file smaller than 5 MiB.');
      const json = await file.text();
      if (!active.current || request.current !== token) return;
      onImport(parseSession(json));
    } catch (reason) {
      if (active.current && request.current === token) {
        setError(reason instanceof Error ? reason.message : 'This session file could not be read.');
      }
    } finally {
      if (active.current && request.current === token) setBusy(false);
    }
  }
  return <div className="session-import">
    <button className="button secondary" type="button" disabled={busy} onClick={() => input.current?.click()}>
      {busy ? 'Reading session...' : label}
    </button>
    <input ref={input} hidden type="file" accept=".json,application/json" aria-label="Import session file" onChange={load} />
    {error && <p className="error-message" role="alert">{error}</p>}
  </div>;
}
