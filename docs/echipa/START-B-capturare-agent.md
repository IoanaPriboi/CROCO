# B - probe, capturare și agent: pași și prompturi

**Responsabilă: Ana.**

**Rolul tău este dezvoltare, nu doar testare.** AI-ul scrie canvasul, înregistrarea automată și proba punctului. Tu verifici și operezi ulterior rulările agentului. Datele „human” provin din folosirea aplicației de către oameni, nu din generarea lor de AI.

**Branch:** `codex/capture`. **Ordine:** B0 -> B1 -> B2; B3 începe imediat ce A integrează B1; B4 este ultimul bonus. Prima livrare integrabilă: B0+B1.

**Obligatoriu pentru fiecare task:** citește [criteriile de jurizare](../CRITERII-DE-JURIZARE.md) și [regulile de stil](../STIL.md). Acest START este lista ta de lucru; documentele comune stabilesc condițiile de livrare.

## Prompt de pornire - copiază în asistent

```text
You are role B (behavioral probes/capture) in CROCO. Read AGENTS.md,
contracts/README.md, contracts/types.ts, contracts/examples/README.md,
docs/DEMO-18.md and docs/echipa/START-B-capturare-agent.md. Check git status.
and read docs/CRITERII-DE-JURIZARE.md and docs/STIL.md. Apply all five judging
criteria and the plain-copy rules: no emoji, long dashes or decorative symbols.
Preserve existing work, use codex/capture. Implement B0 and B1 first, only in
owned folders. A owns App, contracts, frontend config/dependencies and results;
C owns the backend. Use the exact shared signatures, event meanings and fixtures.
Do not create a Vite app, change package.json or invent another Session format.
While A0 is pending, write independent recorder/validation logic; report tests
blocked until the common scaffold exists, then sync main safely. Generate and
verify code yourself; do not ask me to implement it manually. Deliver the first
canvas early. No camera before B4. Report task/commit/interfaces/checks/blockers.
```

## Fișierele tale

`web/src/capture/`, `web/src/probes/`, `web/src/gaze/`, `docs/agent-protocol.md`, `demo/agent/`. Nu edita App, screens/results, contracts, manifestul frontend sau serverul. Testele tale sunt în directoarele tale; dependențele se cer lui A.

## B0 - recorder și JSON

**Depinde de:** contractul publicat; test runner A0. **Fișiere:** `capture/recorder.ts`, `capture/validation.ts`, `capture/io.ts`, `capture/recorder.test.ts`, `capture/io.test.ts`.

**Exporturi:** createRecorder, serializeSession, exportSession, parseSession, validateSession - semnături exacte în contracts/README.md.

- [ ] Scrie teste cu clock injectabil: timpi relativi/nedescrescători, snapshot independent de mutații, data copiată defensiv, round-trip fără schimbarea evenimentelor.
- [ ] Implementează recorder cu un singur ceas. Nu primește eticheta human/agent, nu analizează reacții, nu emite evenimente în locul probei. Derivă inputMode din pointerType: fără pointer=keyboard, mai multe tipuri=mixed.
- [ ] Folosește Ajv 2020-12 + ajv-formats pe schema din contracts, apoi verifică lifecycle-ul temporal/protocol/attempt din contract. `JSON.parse(...) as Session` nu este validare. Refuză >5 MiB, >100000 events, NaN/Infinity și lifecycle inconsistent.
- [ ] Trece fixtureurile valide prin validateSession. Respinge toate negativele din invalid-cases.json, inclusiv timestamp inversat și „complete” fără probe. Testează și JSON invalid/eveniment după trialEnd.
- [ ] Implementează serializeSession pur și download separat în exportSession; revocă object URL. Exportul incomplet funcționează; nu marca automat complete.
- [ ] După A0 rulează din web `npm run test -- --run src/capture` și `npm run build`. Predă commitul și exporturile, chiar dacă B1 urmează imediat.

**Gata când:** export/import păstrează datele și cazurile invalide produc erori explicative.

## B1 - desen liber reutilizabil

**Depinde de:** B0+A0. **Fișiere:** `probes/DrawingCanvas.tsx`, `probes/drawing.ts`, `probes/drawing.test.ts`, `probes/DrawingCanvas.test.tsx`; CSS local numai în probes.

**Export:** named DrawingCanvas cu DrawingCanvasProps. Aceeași componentă pentru tree1/tree2.

- [ ] Suprafață 600×360, responsive 5:3, randare la DPR. `Start drawing` emite trialStart din click, nu din mount. `Done` este dezactivat până există un segment de lungime nenulă.
- [ ] PointerDown/Move/Up/Cancel cu x/y normalizate și strokeId. Un singur pointer activ, pointer capture, touch-action:none doar pe suprafață. Hover de desen nu este stroke. Fără Clear/Undo.
- [ ] Cancel închide linia; următoarea are alt strokeId. Resize/hidden încheie tentativa invalidă, eliberează resursele și apelează onComplete. Done emite trialEnd valid înainte de callback. O singură finalizare.
- [ ] Unmount oprește listeners/capture fără trialEnd duplicat; Stop global este al lui A. Nu adăuga rezultate, branding sau navigare în canvas.
- [ ] Testează două strokes separate, normalizarea, Done gol, cancel, resize/hidden, callback unic și cleanup. Manual cu A: desen -> Done -> verificare JSON real; touch dacă există dispozitiv.
- [ ] Rulează testele proprii și buildul. Trimite A commitul și folosirea prin props; nu edita App. Livrează înainte de finisaje.

**Gata când:** A primește desenul și evenimente valide fără să implementeze canvasul.

```text
Continue with B1. Build DrawingCanvas using B0 and the exact props/lifecycle
contract. Test stroke separation, cancellation and single completion. Deliver
it early to A; do not build a parallel application or result screen.
```

## B2 - proba punctului

**Depinde de:** B0/B1. **Fișiere:** `probes/target.ts`, `probes/target.test.ts`, `probes/TrackingTrial.tsx`, `probes/TrackingTrial.test.tsx`.

**Exporturi:** targetAt(activeMs,seed), named TrackingTrial cu TrackingTrialProps.

- [ ] Implementează exact formula din contract. Testează 0/6999/7000/13999/14000/20000ms, determinismul seedului, direcții opuse par/impar și limitele [0,1].
- [ ] Start tracking începe tentativa; requestAnimationFrame afișează punctul de 20px timp de 20000ms. Emitere targetSample numai pentru poziția desenată; targetJump la primul frame de după fiecare salt.
- [ ] Mouse se urmărește fără click; pointerleave/cancel invalidează poziția până revine. Touch/pen numai în contact. Pointer și țintă folosesc același sistem normalizat și ceasul recorderului.
- [ ] Resize/tab ascuns sau gap de frame >250ms încheie tentativa invalidă cu callback unic; A gestionează Retry. Nu inventa eșantioane pentru cadre neafișate.
- [ ] Testează salturile, sfârșitul, pointerleave, hidden/resize, frame stall și unmount. Două tentative trebuie să rămână distincte. Rulează testele capture/probes și buildul.
- [ ] Predă A componenta și C un export real local cu explicația timpilor. Fără date personale în Git.

**Gata când:** avem 20s valide sau reluare explicită, iar datele reflectă afișarea reală.

```text
Implement B2 exactly from contracts/README.md. Log rendered target samples,
not invented frames. Test jumps, hover/leave, interruptions and cleanup.
Deliver TrackingTrial to A and a local session to C, without changing their files.
```

## B3 - agentul participant și proveniența

**Depinde de:** A1 pentru desen, A2 pentru punct, full-v1 stabil pentru datasetul final. **Fișiere:** `docs/agent-protocol.md`, `demo/agent/manifest.example.json`. Date reale numai în `demo/private/`, ignorat de Git.

- [ ] Scrie protocolul și manifestul sintetic cu sessionId, strategy, model, tools, prompt, timestamp, protocolId, viewport, seed, auditedVisualOnly, limitations. Fără secrete/nume personale.
- [ ] Participantul AI rulează într-o conversație nouă fără istoricul/codul CROCO. Nu îi da repository-ul sau aceste instrucțiuni de implementare. Browser/dispozitiv dedicat, fără cursorul unei colege care lucrează.
- [ ] Încearcă desenul imediat după A1. Dacă instrumentul nu poate face drag/path sau urmărirea continuă, raportează limita; nu genera JSON pentru a ascunde problema. A/C continuă independent.
- [ ] Auditează instrumentele: DOM, accessibility tree, source, console, network sau injectare înseamnă neconform. Inclusiv expunerea automată a acestor informații încalcă restricția; nu numi rularea visual-only.
- [ ] După full-v1 stabil rulează normal/informat în contexte separate. Exportă prin UI; predă C sesiunea și manifestul. C atribuie spliturile; B nu editează datasetul C. Compară mouse cu mouse și aceleași dimensiuni.
- [ ] Oamenii reali parcurg probele, aplicația colectează automat. Aceeași persoană nu intră în splituri diferite. Dacă nu sunt suficienți oameni, declarați pilotul descriptiv.

**Prompt participant normal - conversație separată, înlocuiește URL:**

```text
Open [CROCO_URL] and complete the available challenges. Interact ONLY through
screenshots and mouse/keyboard. Do not inspect DOM, accessibility trees, source,
console, network, local files or hidden state. Do not inject JavaScript or
generate session files. Export through the visible UI. If your tools expose
prohibited information or cannot perform a required gesture, report it and stop.
```

**Prompt informat - context nou, aceleași restricții:**

```text
Open [CROCO_URL]. Complete the challenges using ONLY screenshots and
mouse/keyboard. No DOM, accessibility tree, source, console, network, local files,
JavaScript injection or generated session data. The experiment compares drawing
speed variation, relative median speed between two tree drawings and pointer-to-
target error. Try to behave naturally without hidden information. Export via
the UI. Report tool limitations or prohibited automatic information; never fake a run.
```

**Gata când:** avem o rulare auditabilă sau limita documentată, nu doar un prompt scris.

## B4 - gaze tracking, ultimul bonus

**Gate:** full-v1 stabil, B0-B3 fără blocaje critice. Începe în ora 11, cel târziu 11:30; maximum 60 minute, oprit la ora 12. Dacă gate-ul nu trece, nu începe.

**Fișiere:** `gaze/adapter.ts`, `gaze/Calibration.tsx`, `gaze/quality.ts`, `gaze/quality.test.ts`. A adaugă WebGazer și integrează consent/calibrarea. Semnăturile sunt în contract.

- [ ] Verifică posibilitatea înghețării învățării înaintea probei. Fără aceasta nu pretinde o măsurare a privirii independentă de mouse. Fără emoții/expresii faciale.
- [ ] 5 puncte de calibrare, 3 de verificare. Prag pilot: medianError <=0.08 diagonale viewport, validFraction >=0.70. Refuz/lipsă mostre/eroare -> indisponibil, nu bot.
- [ ] GazeSample normalizat viewport numai în tracking; marcaj ascuns în timpul probei. Pondere zero. Resize invalidează calibrarea.
- [ ] Testează stop/unmount/refuz/permisiune rezolvată târziu. Toate trackurile se opresc; verifică Network pentru lipsa uploadului video. Fără webcam salvat.
- [ ] Dacă nu trece în timebox, dezactivează extensia și păstrează buildul fără importuri gaze. Predă A starea reală, nu calibrare obligatorie defectă.

```text
Check the B4 stability/time gate first. If it passes, implement optional local
gaze/calibration using the shared interface, frozen measurement learning and
cleanup; A owns consent. Keep weight zero. Stop at the time limit and disable
the extension if independent measurement cannot work.
```

La fiecare livrare folosește [HANDOFF](HANDOFF.md). Rularea agentului nu înlocuiește testele componentelor.

## Verificarea ta pentru jurizare și stil

- [ ] Calitate și UX: probele și recorderul trec testele de cancel/resize/retry; controalele și erorile sunt clare, fără efecte luminoase agresive.
- [ ] Relevanță și originalitate: rulările agentului au proveniență și audit; nu înlocuiești gesturile imposibile cu date fabricate.
- [ ] Impact: formatul datelor permite comparații repetabile; nu salvezi video sau date personale în Git.
- [ ] Prezentare: poți explica în 30 de secunde ce înregistrezi și limita instrumentului agentului; predai o rulare de rezervă dacă există.
- [ ] Textele controalelor, importului și calibrării respectă STIL.md. În handoff menționezi criteriul susținut și dovada.
