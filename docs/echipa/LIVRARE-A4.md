# Livrare A4: laboratorul operator

Rol A, Ioana, branch `codex/ui`. A3 este salvat local în `d51e336`; livrarea Anei `44584bf` este integrată prin `b6ce4ff`. Backendul rămâne versiunea Gabi `3facffa`. A4 este local pentru validare; nu s-a făcut push.

## Funcționalitate

- Buton Lab în afara probelor active. Navigarea păstrează rezultatele și comparația importată; la revenire se cere o analiză nouă pentru ambele sesiuni.
- Conectare cu token operator ținut numai în memorie. Disconnect, ieșirea din laborator și erorile 401/503 elimină tokenul și spațiul operator. Răspunsurile întârziate nu refac o conexiune închisă.
- Lista sesiunilor salvate, refresh, selecție și editor de metadate. Human păstrează auditedVisualOnly=null; agenții cer audit explicit. Erorile de split/cohortă/audit vin din backend și sunt afișate fără repararea automată a datelor.
- Creare baseline din reference și human/normal weighting selectate. Adapted reutilizează sursele baseline-ului ales și adaugă informed weighting selectate. Crearea salvează și activează ultima configurație compatibilă conform backendului existent, cu efectul explicat înainte de buton.
- Tabel cu counts, F/D, ponderi, versiune, cohortă și surse. Numai rapoartele F/D sunt derivate pentru afișare din counts, conform START-A; regulile, indicatorii, ponderile și indicele vin din Python.
- Evaluare după versiune explicită. Comparația pereche verifică aceleași reference/rules/cohort și aceleași human/normal weighting, apoi trimite aceleași evaluation IDs către ambele versiuni. Rezultatele individuale și motivele null sunt afișate fără un verdict human/AI.
- Datele de ponderare sunt etichetate separat de rezultatele evaluării. Schimbarea selecției, metadatelor sau versiunii invalidează afișarea evaluării anterioare.

## Fișiere și interfețe

`web/src/api/client.ts` exportă listLabSessions, setLabMetadata, recalibrate și evaluate cu tipurile existente. `labValidation.ts` verifică răspunsurile fără alt contract de transport. Analiza participantului continuă fără Authorization.

`screens/Lab.tsx` și `LabMetadataEditor.tsx` dețin spațiul operator; `results/WeightsTable.tsx` și `labComparison.ts` afișează datele și verifică compatibilitatea versiunilor. App și panourile de rezultate păstrează sesiunea la navigare. Stilurile reutilizează identitatea CROCO, fără dependențe noi.

Nu s-au modificat contractele sau fișierele backendului. Modificările din probe sunt merge-ul livrării Anei, nu o implementare concurentă. Mouse/touchpad rămâne hover; touch/pen rămâne contact.

## Verificări

- 140 de teste frontend în 22 de fișiere; typecheck și build trecute.
- 159 de teste backend trecute. Un avertisment de depreciere Starlette/httpx din dependențele C, fără eșecuri.
- Teste noi: autorizare per cerere, 401/503, metadate, răspunsuri invalide/overflow, potrivirea versiunilor/ID-urilor, lipsa datelor, index=null, comparație pe aceleași sesiuni și curățarea conexiunii.
- Regresie reprodusă înainte de corecție: analiza nu se actualiza după revenirea din lab. Acum ambele panouri refac analiza fără salvare automată sau pierderea comparației.
- Chrome cu Vite/API reale pe porturile QA 5174/8001: autentificare greșită/corectă, PATCH, insufficient-data, baseline, adapted, două evaluări cu aceleași șase ID-uri, deconectare, revenire la rezultate și mobile 320px. Capturile au fost inspectate, fără overflow de pagină sau erori JavaScript. Tabelele pot fi derulate orizontal.
- Acest QA folosește exclusiv fixtureurile sintetice din testele C, într-un SQLite separat sub `.work/`. Cele 15 sesiuni tehnice și ponderile lor nu sunt participanți, agent vizual sau dovezi experimentale. Nu sunt încărcate în baza normală ori în Git.
- Traseul full-v1 a fost verificat din nou după merge-ul Anei: geometrie compatibilă, trei indicatori numerici, export offline, save, X și timeout cu finalizare unică.
- Revizie inline, conform AGENTS.md: verificarea proprietății fișierelor, tokenurilor, protejării sesiunii locale, separării seturilor și limitelor contractului. Fără subagenți sau mesaje trimise colegelor.

## Decizii și limite

- Fără endpoint nou de configurații: UI ține lista creată în vizita curentă. Configurațiile persistă pe server; o versiune cunoscută poate fi evaluată manual după reconectare, însă detaliile ei nu pot fi reîncărcate prin API-ul actual.
- Fără sumar nou în EvaluationResponse: afișăm rezultatele individuale. Counts/F/D din configurație nu sunt prezentate ca statistici ale evaluării.
- Fără pilot care permite aceleași persoane între seturi. Contractul strict cere cel puțin două persoane distincte în fiecare dintre cele trei seturi, fără suprapunere: minimum șase persoane în total, plus rulări auditate de agent.
- Pe serverul local trebuie configurat CROCO_OPERATOR_TOKEN înainte de pornire. Tokenul nu este inclus în aplicație. Pașii sunt în README; rezultatele/exportul participantului nu cer token.
- Rulările reale de agent și datasetul suficient nu sunt livrate prin acest task. Protocolul B3 este integrat; existența documentului nu înseamnă că agentul a fost executat.
- Cele trei propuneri Gabi rămân pentru coordonarea echipei. Banking și extinderea accesibilității rămân amânate conform deciziei Ioanei. Nu se pretinde validare de clasificare sau accesibilitate universală.

## Validarea Ioanei

1. Salvează o sesiune din rezultate. Deschide Lab și conectează-te cu tokenul configurat pe server.
2. Verifică lista, etichetarea și faptul că aceeași persoană păstrează același ID. Erorile de date insuficiente sunt așteptate până avem datasetul necesar.
3. Revino la CROCO și verifică păstrarea desenelor/comparației. Nu se schimbă modul de urmărire a punctului.
4. După validare se poate publica A3, merge-ul Anei și A4. A5 urmează separat, iar camera nu blochează demo-ul.

**Criterii susținute:** calitate prin erori și integrare verificate; relevanță prin rezultate experimentale explicite; originalitate prin adaptarea ponderilor; impact prin configurații persistente și separarea seturilor; prezentare prin un flux operator repetabil. Nu atribuim punctaje și nu prezentăm datele QA drept rezultate reale.
