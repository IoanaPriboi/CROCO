# A - interfață și integrare: pași și prompturi

**Responsabilă: Ioana.**

**Direcția vizuală aprobată:** aplică [IDENTITATE-VIZUALA](../IDENTITATE-VIZUALA.md) în A1-A5. Logo cu ochi în antet, crocodilul hibrid pe intro/tranziții/rezultate; asseturile și tokenurile sunt deja integrate în A0. Nu adăuga animații decorative în probele măsurate.

**Rol:** AI-ul tău construiește ecranele și conectează modulele B/C. Tu coordonezi și verifici în browser. **Branch:** `codex/ui`. **Ordine:** A0 -> A1 -> A2 -> A3 -> A4 -> A5. Prima prioritate este baza comună, nu finisajele.

**Obligatoriu pentru fiecare task:** citește [criteriile de jurizare](../CRITERII-DE-JURIZARE.md) și [regulile de stil](../STIL.md). Acest START este lista ta de lucru; documentele comune stabilesc condițiile de livrare.

## Prompt de pornire - copiază în asistent

```text
You implement role A (frontend/integration) in CROCO. Read AGENTS.md, README.md,
contracts/README.md, contracts/types.ts, docs/DEMO-18.md and
docs/echipa/START-A-interfata.md. Check git status and preserve existing changes.
Also read docs/CRITERII-DE-JURIZARE.md and docs/STIL.md. Apply all five judging
criteria and the approved branding in docs/IDENTITATE-VIZUALA.md. Keep measurement screens quiet.
Follow the plain-copy rules: no emoji, long dashes or decorative symbols.
Use branch codex/ui and this repository, not a separate project. Implement A0
now, then continue with the next unblocked task. Write code and run checks
yourself; English UI only. Do not implement B's recorder/canvas/tracking or C's
numerical analysis. Do not change the shared contract independently. If an
export is missing, work on independent files and report that exact dependency;
do not create a duplicate implementation. At each delivery report task, commit,
files, interfaces, checks and blockers. Commit only files owned by A.
```

## Proprietate și dependențe

Deții configurația frontend (package.json, lockfile, index.html, Vite/TS/Vitest config, `.env.example`), `web/src/main.tsx`, `App.tsx`, `contracts.ts`, `screens/`, `results/`, `api/`, `styles/`, folderul rădăcină `contracts/` și documentația generală. Nu edita `capture/`, `probes/`, `gaze/` sau backendul.

**Atenție:** `web/src/api/` este clientul tău; `api/` din rădăcină este serverul C. Contractele sunt deja publicate, nu le recrea. A este singura persoană care schimbă dependențele frontend. Înainte de B1 poți construi rezultatele pe fixtureuri etichetate; înainte de C1 păstrezi analiza numerică indisponibilă.

## A0 - baza comună

**Depinde de:** nimic. **Fișiere:** configurațiile de mai sus, main/App/contracts, `screens/flow.ts`, `screens/flow.test.ts`, `styles/app.css`.

- [x] Verifică `git status`, `node --version`, `npm --version`. Raportează orice runtime lipsă concret.
- [x] Creează o singură aplicație React + TypeScript + Vite în `web/`. Dacă există fișiere B, nu accepta overwrite/delete; generează scaffold temporar și preia numai fișierele tale.
- [x] Adaugă Ajv + ajv-formats pentru B; Vitest + jsdom + Testing Library React/user-event pentru teste. Configurează scripturile `dev`, `build`, `typecheck`, `test`; build include typecheck. Activează JSON imports și accesul la contractele din rădăcină.
- [x] `web/src/contracts.ts` conține numai `export type * from '../../contracts/types';`. Vite: port 5173, strictPort=true, proxy `/api` -> `http://127.0.0.1:8000`.
- [x] În flow.ts exportă `trialsForProtocol(protocolId: ProtocolId): TrialId[]` și `nextTrial(protocolId: ProtocolId, current: TrialId, outcome: TrialOutcome): TrialId | 'results'`. Invalid întoarce current; valid -> următoarea probă/results; trial incompatibil cu protocol -> eroare. Testează draw/mvp/full și invalid->aceeași probă.
- [x] Afișează CROCO și `Drawing module pending integration` până vine B1. Nu construi canvas concurent. Rulează din web `npm run test -- --run`, `npm run typecheck`, `npm run build`, apoi `npm run dev` și verifică ecranul în browser.
- [x] Publică commitul/PR A0, integrează baza verificată pe main și trimite B/C commitul: `Scaffold ready; sync main`. Adaugă în README comenzile care funcționează efectiv.

**Gata când:** aplicația pornește și B poate folosi test runnerul fără să modifice configurația. B/C nu trebuie să aștepte designul final.

## A1 - primul copac și rezultat local

**Livrat și verificat:** vezi [LIVRARE-A1](LIVRARE-A1.md) pentru integrarea B0/B1, cele 80 de teste și traseul verificat în browser.

**Depinde de:** B0 (recorder/I/O), B1 (DrawingCanvas). Până sosesc, construiește doar helperii vizuali pe fixture sintetic etichetat.

**Fișiere:** App, `screens/Start.tsx`, `screens/Tree.tsx`, `results/Results.tsx`, `results/Replay.tsx`, `results/TreeOverlay.tsx`, `results/drawing.ts`, `results/drawing.test.ts`, styles.

- [x] Start creează id/seed/recorder noi, protocol draw-v1, gazeStatus disabled. Tree afișează exact `Draw a tree.` și montează DrawingCanvas cu trialId=tree1, attempt=1 și callbackurile contractului.
- [x] Nu dubla trialStart/trialEnd emise de B. La invalid arată Retry; incrementează attempt la click. Stop închide tentativa deschisă conform contractului și produce snapshot incomplete; unmount nu dublează finalizarea.
- [x] Exportă helperul vizual `drawingStrokes(session: Session, trialId: 'tree1' | 'tree2'): TrialEvent[][]` din drawing.ts. Selectează ultima tentativă eligibilă conform contractului, separă strokeId/cancel. Teste: două linii rămân separate; ultima tentativă invalidă nu reutilizează una veche. Nu calcula viteze/scoruri.
- [x] Results redă desenul și cronologia din evenimente. Export apelează B.exportSession; importul trece prin B.parseSession. Eroarea nu șterge sesiunea curentă. Fără server arată `Numerical analysis unavailable`.
- [x] Fixtureurile apar numai într-un preview de dezvoltare, cu `Synthetic development fixture`, niciodată ca sesiune live implicită. În A1 pot fi previzualizate prin import explicit, etichetat; nu sunt încărcate automat.
- [x] Rulează test/typecheck/build. Traseul două linii -> Done -> export -> import -> replay a fost verificat prin automatizare în browser, cu fișier descărcat și reimportat; liniile nu se unesc. Predă commitul.

**Gata când:** avem demo-ul minim fără backend.

```text
Continue with A1. Check B0/B1 exports first. Build the draw-v1 flow, real-data
replay and export/import integration. If B is pending, work only on visual
helpers with labeled fixtures. Do not fabricate runtime data. Test and build.
```

## A2 - copac / punct / copac și comparație

**Implementat, verificat și validat de Ioana pentru publicare:** vezi [LIVRARE-A2](LIVRARE-A2.md).

**Depinde de:** A1+B2. **Fișiere:** App, `screens/Tracking.tsx`, flow/tests, results/tests/styles.

- [x] Integrează mvp-v1: tree1 -> tracking -> tree2 -> results. Nu monta probe viitoare în fundal. Tree2 are aceeași cerință, fără primul desen afișat.
- [x] Păstrează suprafețe identice pentru probe. Resize/hidden invalid de la B -> Retry; vechea tentativă rămâne în log. Stop este disponibil în fiecare probă.
- [x] TreeOverlay suprapune desenele în două culori cu legendă. Replay are Play/Pause/Restart, respectă timpii și separarea liniilor.
- [x] A doua sesiune importată rămâne separată, cu ID/protocol/inputMode și `Imported session: provenance not verified`. Numele fișierului nu demonstrează că este agent; metadatele operatorului auditat susțin eticheta.
- [x] Testează flow complet, invalid->retry, import invalid. Manual verifică overlay/replay/Stop. Rulează test/build și livrează. Verificarea automată, inspecția capturilor și validarea Ioanei sunt încheiate.

```text
Implement A2 after A1/B2. Integrate the mvp-v1 flow, two-tree overlay and separate
imported-session comparison. Preserve attempts and explicit provenance. Test
retry/stop/import and run the build; do not modify B's probes.
```

## A3 - text, loading și API

**Implementat și verificat:** vezi [LIVRARE-A3](LIVRARE-A3.md). Ioana a autorizat publicarea versiunii comune după verificarea finală. Pașii de preluare sunt în [PRELUARE-A3-A4](PRELUARE-A3-A4.md).

**Depinde de:** A2; C1/C2 pentru server. Text/loading pot fi construite independent.

**Fișiere:** `screens/Text.tsx`, `screens/Loading.tsx`, `screens/Loading.test.tsx`, `api/client.ts`, `api/client.test.ts`, App/flow/results.

- [x] Adaugă full-v1. Textul `CROCO8` a fost livrat la 32px, cu contrast bun și distorsiune statică (`static-distorted-v2`). Revizia ulterioară cerută de Ioana folosește 20px și `static-distorted-v3-20px`, cu observarea afișării descrisă în `contracts/text-display.md`. Submit acceptă orice input nevid după trim. Loghează numai metadatele contractului, niciodată caracterele introduse. Paste permis.
- [x] Loading: cerc, X de la început, timeout 12000ms, o singură funcție protejată de finalizare. Loghează loadingClose SAU loadingTimeout + un trialEnd. Respectă reduced-motion și regulile pentru tab ascuns din contract.
- [x] Revizie cerută după A4: pointer down/up/cancel în pagina aplicației și mișcări eșantionate la minimum 34ms, numai în timpul loading-ului. Datele au coordonate viewport și zonă; contractul comun include extensia. Filtrul din rezultate permite inspectarea evenimentelor Loading. Nu schimbă scorul.
- [x] Teste cu fake timers: X imediat; timeout; click+timeout simultan -> un callback; după unmount nu apare callback. Revenirea din tab ascuns este acoperită de testul cu ceas controlat; în Chrome a fost verificat și ciclul suspend/resume.
- [x] client.ts exportă `analyzeSession(session: Session): Promise<AnalysisResult>` și `saveSession(session: Session): Promise<SaveResponse>`. Folosește endpointurile relative din contract, fără token operator pentru upload normal.
- [x] Afișează valori reale sau motivul null, fără procent de umanitate. La eroare păstrează Session și arată Retry/Export. Un răspuns întârziat al unei sesiuni vechi nu înlocuiește rezultatul sesiunii noi.
- [x] Teste client pentru 200/409/422 și server indisponibil. Verifică full-v1 cu server oprit/pornit. Rulează test/build. Verificările tehnice sunt încheiate; vezi LIVRARE-A3.
- [x] Ioana a autorizat publicarea A3 după verificarea finală. Schimbările A și commiturile integrate B/C rămân distincte în istoricul Git.

```text
Implement A3 from my role file. Use the fixed text/loading event contract and
C's API types. Preserve sessions on errors. Test the click/timeout race and
offline export. Do not write backend code or numerical classifiers.
```

## A4 - laboratorul, după traseul stabil

**Implementat și verificat:** vezi [LIVRARE-A4](LIVRARE-A4.md). Ioana a autorizat publicarea după verificarea finală. Cele trei propuneri suplimentare de la Gabi rămân neimplementate; extensia pointer pentru loading este documentată separat în [PRELUARE-A3-A4](PRELUARE-A3-A4.md).

**Depinde de:** A3+C3. **Fișiere:** `screens/Lab.tsx`, `results/WeightsTable.tsx`, client.ts/tests.

- [x] Creează ecran operator separat. Token introdus explicit, numai în memorie: fără VITE env, localStorage, export sau Git.
- [x] Adaugă client: `listLabSessions(token): Promise<{items: LabSession[]}>`, `setLabMetadata(id, metadata, token): Promise<LabSession>`, `recalibrate(request, token): Promise<WeightConfig>`, `evaluate(request, token): Promise<EvaluationResponse>`. id/token sunt string; metadata/request au tipurile exacte din types.ts.
- [x] Lista permite PATCH metadate. Afișează erorile C pentru date insuficiente/split/audit; nu „repara” automat cohortele în browser.
- [x] Afișează counts, ponderi, versiune și sursele configului. Compară baseline/adapted numai cu aceleași reference/evaluation și cohorta comună human/normal. D/F pot fi calculate din counts pentru afișare; ponderile/indicele nu se recalculează în TypeScript.
- [x] Testează 401/503, lipsă cohortă și index=null. C3 este integrat. Testele, buildul și verificarea în Chrome cu API real au trecut; datele sintetice de QA rămân separate de experimente.
- [x] Ioana a testat accesul în laborator și a autorizat publicarea după verificarea finală.
- [ ] Datele reale suficiente și rulările auditate ale agentului rămân condiții pentru demonstrarea experimentală a ponderilor.

```text
Implement A4 using C3's real lab endpoints. Keep the token only in memory.
Render counts, weights and held-out comparisons from server results. Do not fit
rules in TypeScript. Verify missing-data/auth errors and build.
```

## A5 - integrare și înghețare

- [ ] Integrează camera numai după B4 verificat și în timebox; refuz/eroare nu blochează traseul. Fără extensie nu afișa calibrare obligatorie.
- [ ] Rulează test/build; C confirmă pytest. Parcurge full-v1 real, export/import, Stop/Retry, server oprit, JSON invalid, două linii, text greșit, X și timeout.
- [ ] La ora 12 de dezvoltare îngheață funcțiile. Pentru checkpointul 18:00 folosește DEMO-18, nu aștepta A4/A5 complete.
- [ ] README descrie numai ce există și comenzile verificate. Pregătește export de rezervă și două repetiții. Publicarea online este opțională dacă demo-ul local merge.

La fiecare predare folosește [HANDOFF](HANDOFF.md). Nu bifa taskul doar pentru că fișierele există; verifică rezultatul.

## Extensie autorizată: analiza desenului și cursorul

- [x] Raport Python separat, 25 de măsurători per copac și 8 comparații, cu formule și motive pentru valori indisponibile.
- [x] Captură viewport pe toate probele la interval nominal de 50 ms, inclusiv hover, observare întreruptă și timpi reali; export/import și validare comună.
- [x] Panou Drawing process și filtru Cursor samples în rezultate. Eticheta schimbării vitezei este explicită.
- [x] Teste frontend/backend, build, contracte și traseu complet în Chrome cu API și bază QA separate. Backendul local actualizat păstrează cele patru sesiuni existente.
- [x] Ioana a autorizat publicarea după auditul datelor și a renunțat explicit la testul manual de zoom. Acesta rămâne netestat; verificările automate nu sunt prezentate ca audit manual.

Detalii și pași pentru colege: [LIVRARE-ANALIZA-DESEN-CURSOR](LIVRARE-ANALIZA-DESEN-CURSOR.md). Extinderea nu reprezintă validarea unui classifier și nu înlocuiește colectarea de date independente.

## Extensie autorizată: index comportamental v2

- [x] Patru familii de factori, redundanță verificată numai pe participanții de
  referință/ponderare și contribuții matematice explicabile.
- [x] Forma afișată, traseul ordonat, pauzele, construcția și urmărirea folosesc
  exporturile existente; v1 și probele rămân separate și neschimbate.
- [x] Lab Expanded index, endpoint operator, script read-only pentru baza reală,
  import/export de raport și instrucțiuni pentru Gabi.
- [x] 245 teste backend, 197 frontend, TypeScript, build, contracte și verificare
  Chrome pe date sintetice. Extracție verificată pe 16 exporturi umane și 10 de agent.
- [ ] Gabi rulează v2 pe cele 38 de sesiuni etichetate; spliturile ei nu sunt
  disponibile local, deci indicii compleți nu au fost calculați aici.

Predare: [LIVRARE-INDEX-V2](LIVRARE-INDEX-V2.md). Reanaliză exploratorie,
fără prag om/bot sau pretenția de validare independentă.

## Verificarea curentă pentru jurizare și stil

Extensie curentă pentru colectare: [punctul randomizat și protocolul full-v3](LIVRARE-PUNCT-RANDOM.md), cu [reperul opțional de 30 de secunde](LIVRARE-REPER-DESEN.md) păstrat. full-v1 și full-v2 rămân importabile. Nu schimbați sau amestecați protocoalele datelor existente.

Revizia următoare, preluată de la Gabi: [text de 5px, cod pe sesiune și unelte C4](LIVRARE-INTEGRARE-TEXT-C4.md). Ioana a cerut ulterior mărirea caracterelor la 6-8px, cu markerul static-distorted-v5-6to8px-seeded; vezi contracts/text-display.md. Proba are pondere zero, iar markerul de prezentare separă această revizie de textul anterior de 20px.

- [ ] Calitate și UX: traseul, Stop/Retry, importul și stările de eroare funcționează; instrucțiunile sunt lizibile, cu focus vizibil și controale accesibile din tastatură.
- [ ] Originalitate: overlay/replay și adaptarea implementată sunt vizibile; cele planificate sunt marcate ca atare.
- [ ] Impact și prezentare: explici utilizarea concretă și limitele; pregătești demo-ul și exportul de rezervă cu B/C.
- [ ] Textele introduse respectă STIL.md: fără emoji, liniuțe lungi, simboluri decorative sau promisiuni neverificate. Diacriticele și notația tehnică necesară rămân.
- [ ] În handoff menționezi criteriul susținut și verificarea efectuată, nu o notă estimată.

## Analiza unificată v3, autorizată de Ioana

- [x] Cei 11 candidați ai Gabrielei, ponderi per factor, un singur motor pentru CLI și Lab.
- [x] Verificări de split, redundanță, valori lipsă și versiuni de raport.
- [x] Teste, contracte, build și import/export în Chrome.
- [ ] Gabi rulează pe baza privată și trimite raportul v3 și graficele actualizate.

Vezi [predarea unificată](LIVRARE-INDEX-UNIFICAT.md).

## Scor fix v3 pentru demo

- [x] Scor numeric la final și la import, din faza adapted a raportului fix.
- [x] Fără recalibrare/salvare automată; lipsurile și incompatibilitățile sunt explicite.
- [x] Verificat în Chrome cu backend real și raportul Gabrielei.

[Pornire pe laptopul demo](DEMO-SCOR-V3.md).
