# CROCO — MVP paralel Implementation Plan

> **Start curent:** Citește mai întâi `README.md`, `AGENTS.md` și `docs/DEMO-18.md`. Interfața este integral în engleză. Demo-ul intermediar este la 18:00, 5 decembrie 2026, ora României; calendarul pe 15 ore de mai jos descrie dezvoltarea completă, nu termenul acestui checkpoint.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans pentru implementarea modulului atribuit. Echipa este formată din trei persoane, fiecare cu propriul asistent. Nu crea automat alți agenți, proiecte sau implementări paralele ale aceluiași modul. Pașii se urmăresc cu checkboxuri.

**Goal:** În 15 ore livrăm un traseu comparabil om–agent, pornind de la un MVP fără cameră, cu proprietar unic per fișier și integrare continuă.

**Architecture:** Frontendul parcurge probele, colectează și redă datele independent de server. Backendul este construit separat și adaugă salvarea și o singură implementare Python a analizei; JSON import/export rămâne rezervă. Camera se adaugă ultima, dacă nu afectează demo-ul.

**Tech Stack:** React, TypeScript, Vite, Canvas, Python, FastAPI, SQLite; Vitest și pytest pentru verificări critice; WebGazer numai ca extensie.

**Spec:** `docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md`

## Global Constraints

- Probele comportamentale ale versiunii active sunt obligatorii; abandonul înseamnă incomplet, nu bot.
- Copacii au aceeași cerință, fără afișarea primului în timpul celui de-al doilea. Nu interpretăm psihologic desenele.
- Textul este static, distorsionat ușor, mare și contrastant; Submit acceptă o încercare nevidă, inclusiv greșită.
- Loading-ul folosește un cerc, fără procent; X de la început și timeout maximum 12 secunde.
- Camera este bonus; refuzul sau datele slabe nu penalizează participantul. Nu salvăm video.
- Gaze, transcrierea și loading-ul au pondere zero în cele 15 ore.
- Agentul primește numai capturi de ecran și folosește mouse/tastatură; audităm respectarea protocolului.
- Comparația principală folosește oameni cu mouse și agent cu mouse. Touch/tastatură sunt marcate separat.
- Probele vizuale/motorii obligatorii nu sunt universal accesibile; nu pretindem că această limită este rezolvată.
- Fără sunet, giroscop, multiplayer, conturi, cookie-uri de reputație sau antrenarea unui model.
- La ora 12 nu se mai adaugă funcții. Ultimele trei ore sunt pentru verificare, corecturi și prezentare.

## Review Focus

1. Pointercancel, resize și tab ascuns: nu unim linii sau timpi incompatibili; B verifică recorderul și punctul (B1/B2).
2. Server oprit sau retry: nu pierdem sesiunea și nu duplicăm înregistrarea; A și C verifică clientul/API-ul (A3/C2).
3. Date lipsă, protocol diferit și scurgere între splituri: fără scor fals, amestec sau validare circulară; C verifică analiza (C1/C3).
4. Agentul folosește DOM ori nu poate executa gesturile: audit și etichetă corectă, fără substituirea datelor; B verifică protocolul (B3).
5. Camera refuzată/slabă sau pornită după rezultate: nu blochează MVP-ul și este oprită corect; B verifică extensia (B4).

## 1. Cine deține fiecare parte

Rolurile A/B/C se înlocuiesc cu numele voastre înainte de lucru. Persoana A este și integrator, nu șeful celorlalte module. Fiecare este responsabilă să înțeleagă și să verifice rezultatul AI-ului său.

| Proprietar | Fișiere și directoare EXCLUSIVE | Ce livrează |
|---|---|---|
| A — interfață și integrare | `web/package.json`, lockfile, configurația frontend, `web/src/App.tsx`, `web/src/contracts.ts`, `web/src/screens/`, `web/src/results/`, `web/src/api/`, `web/src/styles/`, `contracts/`, README și configurația de publicare frontend | Flux, copaci ca ecrane, text/loading, rezultate vizuale, integrarea componentelor B și API C |
| B — capturare și probe | `web/src/capture/`, `web/src/probes/`, `web/src/gaze/`, `docs/agent-protocol.md`, `demo/agent/` | Recorder, canvas reutilizabil, țintă, export/import, rulări vizuale ale agentului, apoi camera |
| C — backend și analiză | `api/`, `demo/datasets/`, `docs/backend-runbook.md` | Modele Python, analiză, FastAPI, SQLite, ponderi, gestionarea seturilor |

**Nimeni nu editează fișierele altuia.** Dacă B are nevoie de o dependență frontend, îi trimite lui A numele și motivul; A modifică manifestul și lockfile. C deține numai dependențele Python. Pentru contractul comun, modificările sunt propuse în mesaj și aplicate numai de A.

**Rezultatele nu sunt construite de două persoane:** A desenează ecranul; C furnizează valorile prin API. B nu construiește alt Results și nu schimbă App.tsx. **Calculele există numai în Python**; A nu implementează o a doua formulă în frontend.

## 2. Primele 30 de minute — singura dependență comună obligatorie

- [ ] A verifică instrucțiunile AGENTS.md existente și starea Git; nu presupune că există deja cod (la redactare sunt doar documente).
- [ ] Împreună alegeți cine este A/B/C, laptopul demo și unde veți integra codul. Verificați accesul practic la agentul vizual.
- [ ] A creează frontendul, comenzile `npm run dev`, `npm run build`, `npm run test -- --run`, directoarele goale și contractele din secțiunea 3. Nu implementează modulele B/C ca „ajutor”.
- [ ] A adaugă fișiere-exemplu în `contracts/examples/`: sesiune validă, sesiune incompletă, rezultat numeric exemplu. C și B verifică împreună schema. Exemplele sunt etichetate sintetice și nu intră în rezultatele experimentului.
- [ ] A face primul commit comun. Fiecare pornește din același commit; nu creați trei aplicații Vite separate.
- [ ] Înghețați schema `schemaVersion: 1`. Modificările ulterioare cer acordul celor trei și o versiune nouă dacă rup compatibilitatea.

Nu puteți elimina toate dependențele, dar le reduceți la acest contract: B poate captura date fără ecranele finale, C le poate analiza din exemple, A poate construi rezultatele cu fixtureuri marcate explicit. Datele fixture nu apar tacit ca rezultate reale.

## 3. Contractele comune care permit lucrul independent

### Sesiune și evenimente

A definește în `web/src/contracts.ts` și `contracts/session-v1.schema.json` aceeași structură. C construiește modelele Pydantic și testează fișierele-exemplu împotriva lor.

```ts
type TrialId = 'tree1' | 'tracking' | 'tree2' | 'text' | 'loading';
type InputMode = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'mixed';
type EventKind = 'trialStart' | 'trialEnd' | 'pointerDown' | 'pointerMove'
  | 'pointerUp' | 'pointerCancel' | 'targetSample' | 'targetJump'
  | 'textEdit' | 'submit' | 'loadingClose' | 'loadingTimeout'
  | 'visibility' | 'resize' | 'gazeSample';
type TrialEvent = {
  trialId: TrialId; attempt: number; kind: EventKind; tMs: number;
  x?: number; y?: number; strokeId?: number; pointerType?: string;
  data?: Record<string, number | string | boolean | null>;
};
type Session = {
  schemaVersion: 1; id: string; createdAt: string;
  protocolId: string; challengeSeed: number; inputMode: InputMode;
  viewport: { width: number; height: number; dpr: number };
  gazeStatus: 'disabled' | 'denied' | 'unreliable' | 'usable';
  events: TrialEvent[]; status: 'running' | 'complete' | 'incomplete';
};
type FeatureId = 'drawSpeedCV' | 'treeSpeedChange' | 'trackingError';
type FeatureValue = { value: number | null; reason: string | null };
type AnalysisResult = {
  sessionId: string; features: Record<FeatureId, FeatureValue>;
  configVersion: string | null; flags: Record<FeatureId, boolean | null>;
  index: number | null; message: string;
};
```

Timpii sunt milisecunde de la începutul sesiunii, dintr-un ceas monoton comun. x/y sunt normalizate în suprafața probei; gaze este normalizat la viewport, cu `data.coordinateSpace='viewport'`. `trialStart` include lățimea/înălțimea suprafeței, iar `trialEnd` include `data.valid` și `data.reason`. Analiza folosește numai tentativa finală validă; reluările rămân în log, nu în calcul.

Protocoluri: `mvp-v1` are copac/punct/copac; `full-v1` adaugă text/loading; integrarea gaze produce `full-gaze-v1`. O schimbare a geometriei, instrucțiunilor sau traseului țintei care afectează comparația cere protocolId nou. Nu combinați aceste versiuni în aceeași calibrare.

### Interfața A ↔ B

B exportă exact aceste funcții/componente; A le importă, fără a le rescrie:

```ts
type RecordEvent = (e: Omit<TrialEvent, 'tMs'>) => void;
type TrialOutcome = { valid: boolean; reason: string | null };
type TrialProps = {
  trialId: TrialId; attempt: number; challengeSeed: number;
  record: RecordEvent; onComplete: (outcome: TrialOutcome) => void;
};
// web/src/capture/recorder.ts
createRecorder(meta: Omit<Session, 'events' | 'status'>): {
  record: RecordEvent; nowMs: () => number;
  snapshot: (status: Session['status']) => Session;
};
// web/src/capture/io.ts
exportSession(session: Session): void;
parseSession(json: string): Session;
// web/src/probes/DrawingCanvas.tsx
DrawingCanvas(props: TrialProps): React.ReactElement;
// web/src/probes/TrackingTrial.tsx
TrackingTrial(props: TrialProps): React.ReactElement;
```

DrawingCanvas include numai suprafața și comanda „Gata”, nu navigarea globală sau pagina de rezultate. A gestionează titlul/instrucțiunile și tranzițiile. TrackingTrial are buton propriu „Începe” și se încheie după 20 s active. O întrerupere invalidează tentativa și permite reluarea; nu contează ca reacție cognitivă.

### Interfața A ↔ C

Până la ora 5, A citește exemplele numai în modul dezvoltare. Lipsa serverului nu produce rezultate numerice inventate: afișează suprapuneri și „Analiza numerică nu este disponibilă”. C livrează:

| Endpoint | Contract |
|---|---|
| `GET /api/health` | `{status: 'ok'}` |
| `POST /api/analyze` | Body Session → AnalysisResult; fără salvare, fără eticheta om/agent |
| `PUT /api/sessions/{id}` | Body Session → `{id, saved: true}`; idempotent pentru același conținut; același ID cu alt conținut → 409 |
| `GET /api/lab/sessions` | Operator autorizat → listă de sesiuni și metadate de cohortă |
| `PATCH /api/lab/sessions/{id}` | Operator → `{label, participantGroupId, split, auditedVisualOnly}` |
| `POST /api/lab/recalibrate` | Operator → `{phase, referenceIds, weightingIds}`; returnează versiune, reguli, ponderi și numărători |
| `POST /api/lab/evaluate` | Operator → `{configVersion, sessionIds}`; returnează rezultate pe setul independent |

`label` este human/agentNormal/agentInformed; `split` este reference/weighting/evaluation. Participantul nu poate atribui aceste metadate la upload. Endpointurile de laborator cer token de operator configurat în mediu și introdus în interfața de laborator, niciodată inclus în bundle. Serverul verifică proveniența operațională a etichetelor, nu autenticitatea biometrică a datelor.

Modelele de laborator au aceleași câmpuri JSON în Python și în interfață:

```ts
type DatasetEntry = {
  session: Session; participantGroupId: string;
  label: 'human' | 'agentNormal' | 'agentInformed';
  split: 'reference' | 'weighting' | 'evaluation';
  auditedVisualOnly: boolean | null;
};
type RuleSet = {
  protocolId: string; inputMode: InputMode; referenceSessionIds: string[];
  rules: Record<FeatureId, {lower:number;upper:number}>;
};
type WeightConfig = {
  version: string; phase: 'baseline' | 'adapted'; rules: RuleSet;
  weightingSessionIds: string[]; weights: Record<FeatureId, number>;
  counts: Record<FeatureId, {
    humanFlagged:number;humanValid:number;
    normalFlagged:number;normalValid:number;
    informedFlagged:number;informedValid:number;
  }>;
};
```

Înainte de recalibrare, analyze întoarce index/configVersion null. După recalibrare poate utiliza configurația activă a aceluiași protocol și inputMode; altfel explică incompatibilitatea. Endpointul evaluate folosește obligatoriu configVersion cerut, nu ultima configurație implicită. Recalibrate returnează WeightConfig; evaluate returnează `{configVersion, results: AnalysisResult[]}`.

## 4. Calendarul și sarcinile fără suprapunere

| Interval | A | B | C | Condiția de integrare |
|---|---|---|---|---|
| 0–0:30 | Proiect comun, contracte | Revizuiește recorder/component props | Revizuiește JSON/API | Un singur contract și commit comun |
| 0:30–2 | A1: început, ecran copac, rezultat local | B1: recorder + canvas + export | C1: modelele și analiza pe fixtureuri | V0 și prima încercare agent, facilitată de B |
| 2–5 | A2: flux MVP, suprapunere, import/comparație | B2: punct și cronologie; B3: agent | C1: indicatori + analyze endpoint, fără SQLite obligatoriu | V1 funcțională fără cameră/server obligatoriu |
| 5–7 | A3: text/loading + client API | B2: verifică date reale; pregătește sesiuni | C2: SQLite + salvare + laborator | V2, baza demo-ului |
| 7–9 | A4: panou vizual, integrare | B3: rulări agent și colectare | C3: ponderi și splituri | Date reale și mecanism funcțional |
| 9–11 | Verifică UI; ajută colectarea | B3: verificare independentă | C3: îngheață configurațiile și compară | V3, sau limită de date afișată clar |
| 11–12 | Integrează extensia numai dacă e gata | B4: cameră, maximum 60 min | Verifică backend/publicare | Nicio extensie nu blochează nucleul |
| 12–15 | Integrare, publicare, prezentare | Test dispozitiv, înregistrare demo | Verifică cifrele, backup date/config | Două repetiții și versiune înghețată |

### A1/A2 — Interfață și rezultate locale

**Files:** `web/src/App.tsx`, `web/src/screens/Start.tsx`, `web/src/screens/Tree.tsx`, `web/src/results/TreeOverlay.tsx`, `web/src/results/Replay.tsx`, `web/src/results/Results.tsx`, `web/src/styles/app.css`, `web/src/screens/flow.ts`, `web/src/screens/flow.test.ts`.

**Consumes:** componentele și recorderul B, Session din contract. **Produces:** flux V0/V1 și rezultate vizuale fără server.

- [ ] A creează un singur App cu flux V0, apoi V1; componentele B se integrează imediat ce exporturile lor există. Nu creează canvas/recorder concurent.
- [ ] Înaintea implementării flow scrie testul că tree1→tracking→tree2→results și că o tentativă invalidă nu avansează automat; rulează și confirmă eșecul relevant.
- [ ] A implementează fluxul și suprapunerea în două culori în coordonatele originale. Importul JSON al agentului este selectat explicit și etichetat, fără presupunerea că orice fișier este real.
- [ ] Verifică două linii separate, aceleași dimensiuni la ambii copaci, primul copac neafișat în proba a doua și redarea fără segmente între strokeId diferite.
- [ ] Rulează `npm run test -- --run` și `npm run build` din `web`; așteptat: PASS și exit 0. Commit exclusiv fișierele A. La ora 5 demo de 60 s al V1.

### B1/B2 — Capturare, punct și import/export

**Files:** `web/src/capture/recorder.ts`, `web/src/capture/io.ts`, `web/src/capture/recorder.test.ts`, `web/src/probes/DrawingCanvas.tsx`, `web/src/probes/TrackingTrial.tsx`, `web/src/probes/target.ts`, `web/src/probes/target.test.ts`.

**Consumes:** contractele A. **Produces:** interfața A↔B de mai sus; `targetAt(activeMs: number, seed: number): {x:number;y:number}`.

- [ ] Scrie testele: timp monoton, pointercancel închide linia, import/export păstrează evenimentele, JSON invalid este respins. Confirmă eșecul înainte de implementare.
- [ ] Implementează recorderul și canvasul folosind Pointer Events; pointer capture și touch-action numai pe suprafață. Gata cere cel puțin o linie; oprirea globală rămâne posibilă.
- [ ] B livrează primul canvas lui A înainte de finisaje. Împreună încercați agentul înainte de ora 2; după integrarea V0, A revine la UI, B deține testul agentului.
- [ ] Implementează ținta lentă cu salturi la 7 și 14 s, seed determinist și final după 20 s active. Înregistrează targetSample la poziția efectiv afișată, pe același ceas cu pointerul.
- [ ] Resize/tab ascuns invalidează tentativa tracking și cere reluare; nu amesteca tentative. Drawing păstrează geometria; resize invalidează tentativa. Testează manual și prin teste de logică țintă 0/7/14/20 s.
- [ ] Exportă fără video, fără textul altor aplicații și fără obiecte nefinite. Coordonate gaze au spațiu separat, neutilizat în MVP.
- [ ] Rulează testele și buildul; verifică un JSON real cu C. Commit numai fișiere B.

### C1 — Indicatori și analiză independentă

**Files:** `api/pyproject.toml`, `api/app/models.py`, `api/app/features.py`, `api/app/main.py`, `api/tests/test_models.py`, `api/tests/test_features.py`, `docs/backend-runbook.md`.

**Consumes:** schema și fixtureurile A. **Produces:** `extract_features(session: Session) -> dict[str, FeatureValue]` și endpoint analyze cu AnalysisResult.

- [ ] C pregătește mediul Python, FastAPI și pytest; documentează comenzile. Nu instalează dependențe frontend.
- [ ] Scrie teste numerice înaintea implementării: viteze mediane 1 și 2 → treeSpeedChange=2/3; aceleași viteze → 0; pointer pe țintă → trackingError=0; lipsa probei → value=null/reason; tip invalid → respins. Rulează `python -m pytest -q` din `api`, confirmă eșecul.
- [ ] Implementează resampling la 50 ms în interiorul liniilor, fără punți peste pauze >200 ms sau între strokeId. Transformă coordonatele în unități de diagonală. drawSpeedCV=std/mean cu minimum 10 segmente valide; mean=0 → null. treeSpeedChange=abs(v1-v2)/((v1+v2)/2), numitor zero → null.
- [ ] trackingError=mediana distanțelor sincronizate valide; sub 50% durată cu pointer valid → null. Păstrează ultima poziție mouse până la ieșire/întrerupere; touch numai în contact. Protocoluri necomparabile nu primesc indice comun.
- [ ] Endpointul analyze întoarce features reale, configVersion=null/index=null înainte de existența unei configurații. Eticheta human/agent nu este intrare a funcției de evaluare.
- [ ] Pornește `python -m uvicorn app.main:app --reload --port 8000`; health=200, analyze pe fixture=200, structură greșită=422. Teste PASS și commit C.

### A3/C2 — Traseul complet și salvare (fișiere distincte)

**A owns:** `web/src/screens/Text.tsx`, `web/src/screens/Loading.tsx`, `web/src/api/client.ts`, `web/src/api/client.test.ts`, integrarea în App.
**C owns:** `api/app/storage.py`, `api/app/session_routes.py`, `api/tests/test_storage.py`, `api/app/main.py`.

**Interfaces:** endpointurile health/analyze/save/lab din secțiunea 3; A exportă `saveSession(session: Session): Promise<{id:string;saved:true}>` și `analyzeSession(session: Session): Promise<AnalysisResult>`.

- [ ] A adaugă text static de șase caractere și font inițial 32 px; fără flash-uri, text minuscul sau corectitudine obligatorie. Înregistrează numai inputType, lungime și corectări în propriul câmp. Paste nu este blocat și nu e dovadă de bot.
- [ ] A scrie testul de finalizare loading o singură dată când X și timeout coincid; apoi implementează X de la început și timeout 12.000 ms. Respectă reduced-motion la cerc. Tab ascuns rămâne context, nu măsură de răbdare.
- [ ] C scrie teste: același upload repetat produce o singură sesiune; ID existent cu alt conținut →409; etichetele trimise de participant nu sunt acceptate drept metadate de laborator. Implementează SQLite cu cale configurabilă și migrare inițială simplă.
- [ ] A păstrează sesiunea până la răspunsul de salvare; eroare → mesaj și retry/export, nu pierderea datelor. Testează oprirea serverului, apoi retry. Refresh în timpul probei nu promite recuperare; anunță ieșirea cât permite browserul și păstrează exportul rezultatului.
- [ ] A verifică text greșit, X imediat și timeout; C verifică restart server și persistență. A rulează build/test; C pytest. Commit separat; A integrează la ora 7.

### C3/A4 — Ponderi și panoul de laborator (fișiere distincte)

**C owns:** `api/app/calibration.py`, `api/app/lab_routes.py`, `api/tests/test_calibration.py`, `demo/datasets/manifest.json`.
**A owns:** `web/src/screens/Lab.tsx`, `web/src/results/WeightsTable.tsx`, `web/src/api/client.ts`.

**Interfaces:** C exportă `fit_rules(reference: list[Session]) -> RuleSet`, `fit_weights(rules: RuleSet, dataset: list[DatasetEntry], phase: str) -> WeightConfig`, `assess(features: dict[str, FeatureValue], config: WeightConfig) -> AnalysisResult`; definește RuleSet/WeightConfig/DatasetEntry în models.py și publică răspunsurile-exemplu către A pentru contract.

- [ ] C scrie teste D=.8/F=.2→weight=.2; D=.4/F=.2→weight≈.0667; D<F→0; lipsa unui grup blochează recalibrarea; sesiuni/persoane duplicate între splituri sunt respinse; toate ponderile zero nu produc verdict „om”.
- [ ] Din reference uman fixează intervale empirice [min,max], minimum două valori valide per indicator. Limitele nu se modifică pe weighting/evaluation. Pe weighting baseline D=agentNormal; adapted D=media ratelor agentNormal/agentInformed. F=alarme false pe oameni. Weight=max(0,D-F)/3; fără renormalizare.
- [ ] Indice=sum(weights pentru flags true), numai cu trei features valide și protocol comparabil; altfel null cu motiv. Păstrează configurațiile cu ID-urile sesiunilor sursă. Reference/weighting nu conțin evaluation.
- [ ] A construiește tabelul cu D/F ca numărător/numitor, ponderi înainte/după, buton recalibrare și mesajul erorilor. Nu desenează procent de umanitate. Tokenul operatorului se introduce separat și nu se comite sau exportă.
- [ ] Colectare țintă: 6–9 persoane distincte împărțite între reference/weighting/evaluation; minimum două rulări per strategie de agent în weighting și două noi în evaluation. Puține exemple înseamnă pilot, nu precizie demonstrată. B operează agentul; toate trei ajută oamenii când nu au integrare critică.
- [ ] Îngheață configurațiile și compară pe aceleași sesiuni evaluation. Nu regla după rezultate. Dacă nu există suficiente date, butonul explică lipsa lor; datele sintetice rămân într-un demo separat, marcat.
- [ ] C rulează pytest și auditul spliturilor; A verifică UI pe răspuns real. Teste/build PASS, commituri separate, integrare până la ora 11.

### B3 — Agent și date, începând de la V0

**Files:** `docs/agent-protocol.md`, `demo/agent/manifest.json`; exporturile sesiunilor sunt locale și excluse din Git. C preia copiile pentru dataset și stabilește spliturile, B nu modifică manifestul C.

- [ ] Pornește participantul într-o conversație separată, fără istoricul construirii proiectului. Prompt normal: „Parcurge [URL] numai prin capturi de ecran și mouse/tastatură. Fără DOM, arbore de accesibilitate, cod, consolă, rețea sau injectarea datelor. Dacă un gest nu poate fi executat, raportează-l. Exportă sesiunea din UI.”
- [ ] Verifică gestul de desen la V0, urmărirea la V1. Dacă agentul nu poate urmări continuu, marchează indicatorul necomparabil, nu îi fabrică mișcări și nu acordă un scor complet din acea lipsă.
- [ ] Rulările V0/V1 sunt verificări de fezabilitate. Colectarea finală pentru ponderi începe pe full-v1 stabil. Nu le amesteca doar pentru a mări numărul de exemple.
- [ ] Promptul informat adaugă descrierea indicatorilor, fără seedul viitor sau datele evaluation. Agentul obișnuit și informat folosesc contexte separate; nu numi schimbarea promptului „reantrenare”.
- [ ] Păstrează prompt/model/tools/viewport/seed și audit vizual. Verifică un jurnal neconform: DOM înseamnă excludere din cohorta visual-only. Agentul folosește browser dedicat, fără să preia cursorul unei colege care lucrează.
- [ ] Livrează lui C sesiuni complete și manifestul provenienței. Păstrează video/screen recording al demo-ului agentului numai dacă poate fi făcut fără date personale, etichetat ca rulare anterioară; nu înregistrează webcamul participanților.

### B4 — Camera, numai după nucleu

**Files:** `web/src/gaze/adapter.ts`, `web/src/gaze/Calibration.tsx`, `web/src/gaze/quality.ts`, `web/src/gaze/quality.test.ts`. Numai A adaugă dependența și integrează în App.

**Interfaces:** `startGaze(onSample: (sample:{x:number|null;y:number|null})=>void): Promise<void>`; `stopGaze():void`; callbackul este timestampat de recorder. Calibration întoarce gazeStatus și eroare de verificare; nu schimbă Session pe ascuns.

- [ ] Gate: V2 stabilă, datele corecte, nicio problemă blocantă de integrare. Experiment limitat la maximum 60 minute, terminat cel târziu la ora 12. Dacă începe mai târziu de ora 11:30, nu îl porni.
- [ ] Cinci puncte de calibrare, trei de verificare; propunere de prag pilot: eroare mediană ≤8% diagonală și ≥70% predicții valide. Testează lipsa mostrelor, refuz și eroare mare; nu prezenta pragul ca standard științific.
- [ ] Prima integrare numai la punct, cu gaze ascuns în timpul probei și redat după. Fără emoții, clipit sau analiză facială separată. Video local, fără upload și fără antrenare pe mouse în proba măsurată.
- [ ] Refuz/eroare → status indisponibil, restul funcționează. Resize invalidează calibrarea; stopGaze oprește trackurile. Teste și verificare Network; A integrează numai dacă poate repeta demo-ul cu și fără cameră.
- [ ] Dacă eșuează, feature flag dezactivat și fișierele experimentale nu sunt importate în buildul de demo. Nu rămâne un ecran de calibrare nefuncțional obligatoriu.

## 5. Cum integrați fără conflicte

1. A creează baza comună; apoi fiecare lucrează într-o copie/ramură proprie: `codex/ui`, `codex/capture`, `codex/backend`. Nu faceți commituri simultane în aceeași copie Git.
2. Fiecare livrează commituri mici numai cu fișierele sale. La verificările de la orele 2/5/7/9/11, trimite: commit, ce funcționează, comanda de verificare și eventualul blocaj.
3. A integrează pe rând într-o ramură de integrare și rulează buildul plus o sesiune scurtă; C confirmă testele backend. Dacă un modul nu trece, rămâne ultima versiune funcțională, iar proprietarul repară.
4. După integrare, fiecare preia baza actualizată înainte de următorul lot de modificări. Nu folosiți force-push și nu copiați manual fișiere peste modificările altcuiva.
5. Blocaj mai lung de 15 minute: spuneți ce intrare lipsește. Folosiți fixtureul contractului în dezvoltare, nu o implementare concurentă. Pentru schimbări de contract, opriți numai integrarea dependentă și cereți acordul celor trei.

## 6. Ce faceți dacă un prag nu este atins

| Situație | Decizie |
|---|---|
| Ora 2: agentul nu desenează | B investighează capabilitatea instrumentului; A/C continuă. Nu adăugați cameră ca înlocuitor al comparației. |
| Ora 5: V1 incompletă | Opriți extensiile; integrați copaci/punct/export înainte de text/loading. |
| Ora 7: API instabil | Demo local cu JSON; C repară, A/B nu sunt blocate. Nu pretindeți salvare centrală. |
| Ora 9: lipsesc datele | Colectare și comparație vizuală au prioritate față de finisaje și cameră. |
| Ora 11: V2/V3 are defecte | Camera nu începe. B ajută verificarea și rulările agentului. |
| Ora 12 | Înghețare funcții. Doar defecte blocante, backup și prezentare. |

## 7. Ultimele trei ore și criteriul „gata”

- [ ] `npm run test -- --run` și `npm run build` în web; `python -m pytest -q` în api: toate trec. Fără teste repetitive pentru detalii cosmetice.
- [ ] O sesiune completă reală: copac/punct/copac/text/loading, salvare sau export confirmat, import și redare. Verificați X imediat, timeout, text greșit, cameră refuzată, resize și server căzut.
- [ ] Publicare HTTPS a interfeței/API numai pe o platformă disponibilă; SQLite pe disc persistent. Dacă nu este disponibilă, demo local și adresa accesibilă agentului sunt pregătite. Nu porniți configurarea unui serviciu nou în ultima oră.
- [ ] Nicio etichetă a participantului nu intră în funcția assess. Cifrele, sursa rulărilor și configurațiile folosite se pot explica.
- [ ] Rulări reale anterioare și JSON de rezervă; date sintetice etichetate separat. Două repetiții ale prezentării de 3–4 minute.
- [ ] Fiecare colegă poate explica propriul modul în 30 secunde: ce intră, ce calculează și ce nu demonstrează.

## Self-review al planului

- [x] Actualizează explicit vechiul plan și documentul conceptual fără a pretinde implementare.
- [x] Fiecare fișier are proprietar unic; App/config/contracte au un singur editor.
- [x] Frontendul nu așteaptă backendul, iar calculele nu sunt duplicate în două limbaje.
- [x] Interfețele B și API-ul C sunt definite înaintea sarcinilor dependente.
- [x] Camera este ultima, cu limită de timp; toate probele convenite au task.
- [x] Fiecare risc Review Focus are test sau verificare explicită la proprietar.
- [x] Există reguli de integrare, praguri de timp și o versiune funcțională de rezervă.
