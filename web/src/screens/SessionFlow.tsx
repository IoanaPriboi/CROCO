import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Recorder, RecordEvent, Session, Surface, TrialId } from '../contracts';
import { nextTrial } from './flow';
import { Tree } from './Tree';
import { Tracking } from './Tracking';
import { Text } from './Text';
import { Loading } from './Loading';
import { useCursorRecorder } from './useCursorRecorder';

export function SessionFlow({ recorder: baseRecorder, onFinish }: { recorder: Recorder; onFinish: (session: Session) => void }) {
  const recorder = useCursorRecorder(baseRecorder);
  const [meta] = useState(() => recorder.snapshot('running'));
  const [trial, setTrial] = useState<TrialId>('tree1');
  const [surface, setSurface] = useState<Surface | null>(null);
  const [fits, setFits] = useState(true);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => { frame.current?.querySelector('h1')?.focus(); }, [trial]);
  useLayoutEffect(() => {
    if (!surface || !frame.current) return;
    const element = frame.current;
    const measure = () => setFits(element.getBoundingClientRect().width >= surface.width - .1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [surface]);
  const onEvent: RecordEvent = event => {
    if (event.kind === 'trialStart') setSurface(current => current ?? {
      width: Number(event.data?.width), height: Number(event.data?.height),
    });
  };
  function advance() {
    const next = nextTrial(meta.protocolId, trial, { valid: true, reason: null });
    if (next === 'results') onFinish(recorder.snapshot('complete'));
    else setTrial(next);
  }
  const props = { recorder, challengeSeed: meta.challengeSeed, onAdvance: advance, onFinish, onEvent, fits };
  return <div ref={frame} className="run-frame" style={{ maxWidth: surface?.width }}>
    {trial === 'text' ? <Text key={trial} {...props} fits />
      : trial === 'loading' ? <Loading key={trial} {...props} fits />
      : trial === 'tracking' ? <Tracking key={trial} {...props} randomized={meta.protocolId === 'full-v3'} />
      : <Tree key={trial} {...props} trialId={trial === 'tree2' ? 'tree2' : 'tree1'} guided={meta.protocolId === 'full-v2' || meta.protocolId === 'full-v3'} />}
  </div>;
}
