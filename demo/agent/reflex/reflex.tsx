// CROCO Reflex: experimental playground outside the repo and the shared contract.
// Measures reaction to unexpected signals. Not validated; never a verdict.
// Visual style follows docs/IDENTITATE-VIZUALA.md (tokens, wordmark, mascot outside measurement).
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import wordmark from '../../../web/src/assets/croco-wordmark-v1.png';
import mascot from '../../../web/src/assets/croco-mascot-v1.png';

type Signal = 'sound' | 'flash' | 'vibration';
type Response = 'key' | 'pointer' | 'voice';
type Outcome = 'hit' | 'late' | 'anticipation' | 'miss';
type Phase = 'welcome' | 'setup' | 'briefing' | 'running' | 'done' | 'stopped';
type Trial = { index: number; delayMs: number; signalAtMs: number; reactionMs: number | null; outcome: Outcome; input: string | null };
type EarlyPress = { tMs: number; input: string };

const SIGNALS = 10;
const MIN_DELAY = 1500;
const MAX_DELAY = 4000;
const MISS_AFTER = 2000;
const ANTICIPATION_MS = 100;

const SpeechRec: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
// Desktop Chrome defines vibrate() as a no-op; offer it only on touch devices.
const canVibrate = typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
const canSpeak = typeof window.speechSynthesis !== 'undefined';
// ?mute in the URL silences voice and beep, for automated checks only.
const MUTED = new URLSearchParams(location.search).has('mute');

const SIGNAL_TEXT: Record<Signal, string> = {
  sound: 'a short beep',
  flash: 'a soft change of the screen colour',
  vibration: 'a short vibration',
};
const RESPONSE_TEXT: Record<Response, string> = {
  key: 'press any key, for example Space',
  pointer: 'click or tap anywhere',
  voice: 'say yes',
};

/* ---------- voice guidance (Web Speech synthesis, local to the browser) ---------- */
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'en-US' && v.localService) ?? voices.find((v) => v.lang.startsWith('en'));
}
/** Resolves true if the browser actually spoke, false if speech was blocked or failed. */
function speak(text: string): Promise<boolean> {
  if (!canSpeak) return Promise.resolve(false);
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.95;
    if (MUTED) u.volume = 0;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    let started = false;
    let done = false;
    const end = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      clearTimeout(startCheck);
      resolve(ok);
    };
    // onend is not reliable in every browser; resolve on a length-based fallback too.
    const fallback = window.setTimeout(() => end(started), 1500 + text.length * 80);
    // Browsers block speech before the first user interaction; detect that.
    const startCheck = window.setTimeout(() => {
      if (!started && !synth.speaking) end(false);
    }, 1500);
    u.onstart = () => { started = true; };
    u.onend = () => end(true);
    u.onerror = () => end(started);
    synth.speak(u);
  });
}
const silence = () => canSpeak && window.speechSynthesis.cancel();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const WELCOME = 'Welcome to CROCO Reflex. Voice guidance is on. ' +
  'If you do not want the voice, press any key now. Otherwise, the voice will continue.';

/* ---------- signals ---------- */
let audio: AudioContext | null = null;
function beep() {
  audio ??= new AudioContext();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(MUTED ? 0.0002 : 0.3, audio.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.15);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.16);
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function stats(values: number[]) {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1));
  return { median: median(values), mean, sd, cv: sd / mean };
}

const css = `
:root {
  font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
  color: #123d26; background: #f0f5e5;
  --ink: #123d26; --muted: #46604c; --leaf: #a7cf62; --leaf-soft: #e0edbc;
  --paper: #fffef7; --peach: #ffce95; --blue: #2152bb; --outline: 3px solid var(--ink);
}
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; }
p, li { line-height: 1.6; }
button, input { font: inherit; }
button:focus-visible, input:focus-visible, summary:focus-visible { outline: 3px solid var(--blue); outline-offset: 6px; }
.shell { max-width: 1240px; min-height: 100svh; margin: auto; padding: 0 40px; display: flex; flex-direction: column; }
.header { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 20px 0; }
.wordmark { display: block; width: 152px; height: auto; }
.label { color: var(--muted); font-size: 13px; }
.screen { flex: 1; width: 100%; max-width: 620px; margin: 0 auto; padding: 16px 0 40px; }
.center { text-align: center; }
.mascot { display: block; width: 200px; max-width: 100%; height: auto; margin: 0 auto 20px; }
h1 { font-size: clamp(32px, 5vw, 46px); line-height: 1.08; letter-spacing: -1px; margin: 0 0 12px; }
h2 { font-size: 22px; margin: 28px 0 12px; }
.lead { color: var(--muted); font-size: 18px; margin: 0 0 8px; }
.primary {
  min-height: 56px; border: var(--outline); background: var(--leaf); color: var(--ink);
  border-radius: 18px 12px 20px 12px; font-size: 18px; font-weight: 800; padding: 12px 28px;
  box-shadow: 3px 4px 0 var(--ink); cursor: pointer;
}
.primary:active { transform: translate(2px, 2px); box-shadow: 1px 2px 0 var(--ink); }
.button {
  min-height: 48px; padding: 10px 20px; border: 2px solid var(--ink); border-radius: 12px 9px 14px 9px;
  background: var(--paper); color: var(--ink); font-size: 16px; font-weight: 700; cursor: pointer;
}
.button[aria-pressed="true"] { background: var(--leaf); }
.voice-bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: center; margin: 4px 0 20px; }
fieldset { border: 2px solid var(--ink); border-radius: 14px 10px 16px 10px; background: var(--paper); margin: 18px 0; padding: 10px 18px 14px; }
legend { padding: 0 8px; font-weight: 800; }
label.option { display: flex; gap: 12px; align-items: center; padding: 10px 0; cursor: pointer; font-size: 17px; }
label.option input { width: 22px; height: 22px; accent-color: var(--ink); flex: none; }
.hint { color: var(--muted); font-size: 14px; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 24px; }
.stage { min-height: 52vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 18px; }
.stage .big { font-size: 28px; font-weight: 800; margin: 0; }
.flash { position: fixed; inset: 0; background: rgba(33, 82, 187, 0.28); pointer-events: none; }
table { border-collapse: collapse; width: 100%; margin: 12px 0; background: var(--paper); }
th, td { border-bottom: 1px solid #d5dfc9; padding: 10px; text-align: left; font-variant-numeric: tabular-nums; }
th { font-size: 14px; color: var(--muted); }
.values { display: flex; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
.value { flex: 1 1 160px; padding: 14px 16px; background: var(--paper); border: 2px solid var(--ink); border-radius: 12px 9px 14px 9px; }
.value b { display: block; font-size: 26px; }
.value span { color: var(--muted); font-size: 14px; }
.notice { padding: 12px 18px; border: 2px solid var(--ink); border-radius: 12px; background: var(--peach); }
.notice p { margin: 8px 0; }
.footer { padding: 18px 0; text-align: center; color: var(--muted); font-size: 13px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;

function App() {
  const [signal, setSignal] = useState<Signal>('sound');
  const [response, setResponse] = useState<Response>('key');
  const [voiceOn, setVoiceOn] = useState(false);
  const [phase, setPhase] = useState<Phase>('welcome');
  const [asking, setAsking] = useState(false);
  const askRef = useRef(false);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [early, setEarly] = useState<EarlyPress[]>([]);
  const [flash, setFlash] = useState(false);
  const [meta, setMeta] = useState<{ id: string; createdAt: string } | null>(null);
  const [announce, setAnnounce] = useState('');
  const run = useRef<{ origin: number; signalAt: number | null; index: number; delay: number; timer: number | null; trials: Trial[]; early: EarlyPress[]; rec: any; lastMissed: Trial | null } | null>(null);
  const voiceRef = useRef(voiceOn);
  voiceRef.current = voiceOn;
  const headingRef = useRef<HTMLHeadingElement>(null);

  const say = (text: string) => (voiceRef.current ? speak(text) : Promise.resolve());

  const instructions = () =>
    `CROCO Reflex. You will get ${SIGNALS} signals at unpredictable moments. ` +
    `The signal is ${SIGNAL_TEXT[signal]}. When you notice it, ${RESPONSE_TEXT[response]}. ` +
    `Do not respond before the signal. Press Escape at any time to stop. ` +
    `To start now, press any key. To change the signal or the response first, press Tab to move between options.`;

  const now = () => performance.now() - (run.current?.origin ?? 0);

  const finish = (status: 'done' | 'stopped') => {
    const r = run.current;
    if (!r) return;
    if (r.timer !== null) clearTimeout(r.timer);
    try { r.rec?.stop(); } catch {}
    setTrials([...r.trials]);
    setEarly([...r.early]);
    setFlash(false);
    run.current = null;
    setPhase(status);
  };

  const schedule = () => {
    const r = run.current;
    if (!r) return;
    if (r.index >= SIGNALS) return finish('done');
    r.delay = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY);
    r.signalAt = null;
    r.timer = window.setTimeout(() => {
      if (run.current !== r) return;
      r.signalAt = now();
      r.lastMissed = null;
      if (signal === 'sound') beep();
      if (signal === 'vibration') navigator.vibrate(150);
      if (signal === 'flash') {
        setFlash(true);
        window.setTimeout(() => setFlash(false), 300);
      }
      r.timer = window.setTimeout(() => {
        if (run.current !== r || r.signalAt === null) return;
        const missed: Trial = { index: r.index + 1, delayMs: r.delay, signalAtMs: r.signalAt, reactionMs: null, outcome: 'miss', input: null };
        r.trials.push(missed);
        r.lastMissed = missed;
        r.index += 1;
        setTrials([...r.trials]);
        schedule();
      }, MISS_AFTER);
    }, r.delay);
  };

  const respond = (input: string) => {
    const r = run.current;
    if (!r) return;
    const t = now();
    if (r.signalAt === null && r.lastMissed) {
      // Response after the 2 s window but before the next signal: kept as late.
      r.lastMissed.reactionMs = t - r.lastMissed.signalAtMs;
      r.lastMissed.outcome = 'late';
      r.lastMissed.input = input;
      r.lastMissed = null;
      setTrials([...r.trials]);
      return;
    }
    if (r.signalAt === null) {
      r.early.push({ tMs: t, input });
      setEarly([...r.early]);
      return;
    }
    if (r.timer !== null) clearTimeout(r.timer);
    const reactionMs = t - r.signalAt;
    r.trials.push({
      index: r.index + 1, delayMs: r.delay, signalAtMs: r.signalAt, reactionMs, input,
      outcome: reactionMs < ANTICIPATION_MS ? 'anticipation' : 'hit',
    });
    r.index += 1;
    r.signalAt = null;
    setTrials([...r.trials]);
    schedule();
  };

  // Input during the run. The voice stays silent here so it cannot mask or mimic a signal.
  useEffect(() => {
    if (phase !== 'running' && phase !== 'briefing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopAll();
        return;
      }
      if (phase !== 'running' || response !== 'key' || e.repeat || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      e.preventDefault();
      respond(`key:${e.code || e.key}`);
    };
    const onPointer = (e: PointerEvent) => {
      if (phase !== 'running' || response !== 'pointer') return;
      if ((e.target as HTMLElement).closest('[data-ignore]')) return;
      respond(`pointer:${e.pointerType}`);
    };
    const onHidden = () => { if (document.visibilityState === 'hidden') finish('stopped'); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [phase, response]);

  useEffect(() => () => { silence(); finish('stopped'); }, []);

  // Move focus to each new screen's heading so keyboard and screen reader users land there.
  useEffect(() => { headingRef.current?.focus(); }, [phase]);

  // Spoken summary at the end.
  useEffect(() => {
    if (phase === 'stopped') void say('Stopped. The session is incomplete. Press any key to try again, or Tab to find Export results.');
    if (phase !== 'done') return;
    const measured = trials.filter((t) => t.outcome === 'hit' || t.outcome === 'late').map((t) => t.reactionMs!);
    const s = stats(measured);
    const missed = trials.filter((t) => t.outcome === 'miss').length;
    const text = `Finished. ${measured.length} of ${SIGNALS} signals got a response. ${missed} missed. ` +
      (s ? `Median reaction ${Math.round(s.median)} milliseconds. ` : 'Not enough responses to calculate a median. ') +
      'This is not a verdict. Press any key to try again, or Tab to hear the details and export the results.';
    setAnnounce(text);
    void say(text);
  }, [phase]);

  // Welcome: ask once whether the user wants the voice. Any key during the question turns it off.
  const ask = async () => {
    if (askRef.current) return;
    askRef.current = true;
    setAsking(true);
    voiceRef.current = true;
    setVoiceOn(true);
    const spoke = await speak(WELCOME);
    if (!askRef.current) return; // user opted out
    if (!spoke) {
      // Blocked before any interaction: stay on the welcome screen and wait for a key.
      askRef.current = false;
      setAsking(false);
      voiceRef.current = false;
      setVoiceOn(false);
      return;
    }
    await wait(3000);
    if (!askRef.current) return;
    askRef.current = false;
    setAsking(false);
    setPhase('setup');
    void speak(instructions());
  };
  const optOut = () => {
    askRef.current = false;
    setAsking(false);
    silence();
    voiceRef.current = false;
    setVoiceOn(false);
    setPhase('setup');
  };

  useEffect(() => {
    if (phase !== 'welcome') return;
    void ask(); // works only where the browser allows speech without a click
    const onKey = (e: KeyboardEvent) => {
      if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      e.preventDefault();
      if (askRef.current) optOut();
      else void ask();
    };
    const onPointer = () => {
      if (askRef.current) optOut();
      else void ask();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [phase]);

  // Any key starts from the settings screen and restarts from the results screen.
  // Excluded: Tab and modifiers (navigation), Escape (stop), keys typed on a control
  // (Space/arrows change options there), and a short guard after the screen appears
  // so the key that turned off the voice, or a late response, never starts a run.
  const shownAt = useRef(0);
  useEffect(() => { shownAt.current = performance.now(); }, [phase]);
  useEffect(() => {
    if (phase !== 'setup' && phase !== 'done' && phase !== 'stopped') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock'].includes(e.key)) return;
      const t = e.target as HTMLElement;
      if (t.closest('button, input, label, select, textarea, a')) return; // control keeps its own behaviour
      if (performance.now() - shownAt.current < (phase === 'setup' ? 800 : 1500)) return;
      e.preventDefault();
      if (phase === 'setup') void start();
      else { silence(); setPhase('setup'); void say(instructions()); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, signal, response]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    voiceRef.current = next;
    if (next) void speak(`Voice guidance on. ${instructions()}`);
    else silence();
  };

  const chooseSignal = (s: Signal) => {
    setSignal(s);
    void say(`Signal: ${SIGNAL_TEXT[s]}.` + (s === 'flash' && voiceRef.current ? ' This signal is visual only.' : ''));
  };
  const chooseResponse = (r: Response) => {
    setResponse(r);
    void say(`Response: ${RESPONSE_TEXT[r]}.`);
  };

  const start = async () => {
    if (signal === 'sound') { audio ??= new AudioContext(); void audio.resume(); }
    setMeta({ id: crypto.randomUUID(), createdAt: new Date().toISOString() });
    setTrials([]);
    setEarly([]);
    setAnnounce('');
    setPhase('briefing');
    const marker = {};
    (run as any).briefing = marker;
    await say(`Get ready. ${SIGNALS} signals. When you notice ${SIGNAL_TEXT[signal]}, ${RESPONSE_TEXT[response]}. Starting now.`);
    if ((run as any).briefing !== marker) return;
    // Short quiet gap after the voice so the first signal never overlaps speech.
    await new Promise((r) => setTimeout(r, voiceRef.current ? 1000 : 300));
    if ((run as any).briefing !== marker || document.visibilityState === 'hidden') return;
    run.current = { origin: performance.now(), signalAt: null, index: 0, delay: 0, timer: null, trials: [], early: [], rec: null, lastMissed: null };
    if (response === 'voice' && SpeechRec) {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      let lastVoice = -Infinity;
      rec.onresult = () => {
        const t = performance.now();
        if (t - lastVoice < 700) return; // interim results repeat for one utterance
        lastVoice = t;
        respond('voice');
      };
      rec.onend = () => { if (run.current?.rec === rec) try { rec.start(); } catch {} };
      run.current.rec = rec;
      try { rec.start(); } catch {}
    }
    setPhase('running');
    schedule();
  };

  const stopAll = () => {
    silence();
    (run as any).briefing = null;
    if (run.current) finish('stopped');
    else setPhase('stopped');
  };

  const exportJson = () => {
    const payload = {
      format: 'croco-reflex-experimental',
      formatVersion: 0,
      note: 'Experimental playground data. Not part of the CROCO session contract v1.',
      id: meta?.id, createdAt: meta?.createdAt, status: phase === 'done' ? 'complete' : 'incomplete',
      settings: { signal, response, voiceGuidance: voiceOn, signals: SIGNALS, minDelayMs: MIN_DELAY, maxDelayMs: MAX_DELAY, missAfterMs: MISS_AFTER, anticipationMs: ANTICIPATION_MS },
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      trials, earlyPresses: early,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `croco-reflex-${meta?.id ?? 'session'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    void say('Results exported.');
  };

  const measured = trials.filter((t) => t.outcome === 'hit' || t.outcome === 'late').map((t) => t.reactionMs!);
  const s = stats(measured);
  const count = (o: Outcome) => trials.filter((t) => t.outcome === o).length;

  return (
    <div className="shell">
      <style>{css}</style>
      {flash && <div className="flash" aria-hidden="true" />}
      <header className="header">
        <img className="wordmark" src={wordmark} alt="CROCO" />
        <span className="label">Reflex playground</span>
      </header>
      <div className="sr-only" aria-live="polite">{announce}</div>

      {phase === 'welcome' && (
        <main className="screen center">
          <img className="mascot" src={mascot} alt="Croco, a green crocodile with one robotic eye" />
          <h1 ref={headingRef} tabIndex={-1}>CROCO Reflex</h1>
          <p className="lead" aria-live="polite">
            {asking
              ? 'Voice guidance is on. Press any key now if you do not want the voice. Otherwise it will continue.'
              : 'Press any key or tap anywhere to begin with voice guidance.'}
          </p>
          {asking && <p className="hint">Waiting a few seconds for your choice.</p>}
        </main>
      )}

      {phase === 'setup' && (
        <main className="screen">
          <div className="center">
            <img className="mascot" src={mascot} alt="Croco, a green crocodile with one robotic eye" />
            <h1 ref={headingRef} tabIndex={-1}>CROCO Reflex</h1>
            <p className="lead">React when a signal arrives at an unpredictable moment.</p>
            <div className="voice-bar">
              {canSpeak ? (
                <>
                  <button type="button" className="button" aria-pressed={voiceOn} onClick={toggleVoice}>
                    {voiceOn ? 'Voice guidance: on' : 'Turn on voice guidance'}
                  </button>
                  {voiceOn && <button type="button" className="button" onClick={() => void speak(instructions())}>Repeat instructions</button>}
                </>
              ) : <span className="hint">Voice guidance is not available in this browser.</span>}
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void start(); }}>
            <fieldset>
              <legend>Signal</legend>
              <label className="option"><input type="radio" name="signal" checked={signal === 'sound'} onChange={() => chooseSignal('sound')} />Short beep</label>
              <label className="option"><input type="radio" name="signal" checked={signal === 'flash'} onChange={() => chooseSignal('flash')} />Soft change of the screen colour, at least 1.5 s apart</label>
              <label className="option"><input type="radio" name="signal" disabled={!canVibrate} checked={signal === 'vibration'} onChange={() => chooseSignal('vibration')} />Short vibration{canVibrate ? '' : ' (not supported on this device)'}</label>
            </fieldset>
            <fieldset>
              <legend>Response</legend>
              <label className="option"><input type="radio" name="response" checked={response === 'key'} onChange={() => chooseResponse('key')} />Any key, for example Space</label>
              <label className="option"><input type="radio" name="response" checked={response === 'pointer'} onChange={() => chooseResponse('pointer')} />Click or tap anywhere</label>
              <label className="option"><input type="radio" name="response" disabled={!SpeechRec} checked={response === 'voice'} onChange={() => chooseResponse('voice')} />Say "yes"{SpeechRec ? ' (speech recognition adds its own delay)' : ' (not supported in this browser)'}</label>
            </fieldset>
            <p>There are {SIGNALS} signals. Respond as soon as you notice each one, not before. Press Escape at any time to stop.</p>
            <p className="hint">The voice speaks only before and after the signals, never during them.</p>
            <div className="actions"><button type="submit" className="primary">Start</button></div>
            <p className="hint center">Keyboard: press any key to start with the selected options. Use Tab to change them first.</p>
          </form>
        </main>
      )}

      {(phase === 'briefing' || phase === 'running') && (
        <main className="screen">
          <div className="stage" aria-live="polite">
            <h1 ref={headingRef} tabIndex={-1} className="big">
              {phase === 'briefing' ? 'Get ready.' : `When you notice the signal, ${RESPONSE_TEXT[response]}.`}
            </h1>
            <p className="hint">Signal {Math.min(trials.length + 1, SIGNALS)} of {SIGNALS}. Press Escape to stop.</p>
            <button type="button" className="button" data-ignore onClick={stopAll}>Stop</button>
          </div>
        </main>
      )}

      {(phase === 'done' || phase === 'stopped') && (
        <main className="screen">
          <div className="center">
            <img className="mascot" src={mascot} alt="Croco, a green crocodile with one robotic eye" />
            <h1 ref={headingRef} tabIndex={-1}>{phase === 'done' ? 'Finished' : 'Stopped'}</h1>
            {phase === 'stopped' && <p className="lead">The session is incomplete.</p>}
          </div>
          <div className="values">
            <div className="value"><b>{s ? `${Math.round(s.median)} ms` : 'Not enough data'}</b><span>Median reaction, including late responses</span></div>
            <div className="value"><b>{s ? s.cv.toFixed(2) : 'Not enough data'}</b><span>Variation (CV)</span></div>
            <div className="value"><b>{count('hit')} / {count('late')} / {count('miss')}</b><span>On time / late / missed</span></div>
          </div>
          <p>Too fast (under 100 ms): {count('anticipation')}. Responses before a signal: {early.length}.</p>
          <table>
            <caption className="sr-only">Reaction for each signal</caption>
            <thead><tr><th scope="col">Signal</th><th scope="col">Wait before signal</th><th scope="col">Reaction</th><th scope="col">Result</th></tr></thead>
            <tbody>
              {trials.map((t) => (
                <tr key={t.index}><td>{t.index}</td><td>{(t.delayMs / 1000).toFixed(2)} s</td>
                  <td>{t.reactionMs === null ? 'none' : `${Math.round(t.reactionMs)} ms`}</td>
                  <td>{t.outcome === 'hit' ? 'On time' : t.outcome === 'late' ? 'Late (after 2 s)' : t.outcome === 'miss' ? 'Missed' : 'Too fast (under 100 ms)'}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="notice">
            <p>Reference patterns, for discussion only. This result is not a verdict and the thresholds are not validated.</p>
            <ul>
              <li>People often respond in about 0.2 to 0.6 s, with visible variation between signals. Voice responses are slower.</li>
              <li>A screenshot-based AI agent needs time to capture and read the screen, so we expect responses of several seconds, or misses, with little variation.</li>
              <li>A script can respond very fast and very regularly, often under 100 ms.</li>
            </ul>
            <p>Slow, missed or irregular responses can come from many human reasons, including disability or a distracting environment. They do not mean bot.</p>
          </div>
          <div className="actions">
            <button type="button" className="primary" onClick={() => { silence(); setPhase('setup'); }}>Try again</button>
            <button type="button" className="button" onClick={exportJson}>Export results</button>
          </div>
          <p className="hint center">Keyboard: press any key to try again.</p>
        </main>
      )}
      <footer className="footer">AI evolves. Verification adapts.</footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
