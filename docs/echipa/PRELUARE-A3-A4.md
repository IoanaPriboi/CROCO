# Preluarea versiunii comune A3/A4

Document istoric pentru livrarea A3/A4. Pentru versiunea curentă, modificările Python, captura cursorului/textului și pașii de colectare urmați [LIVRARE-ANALIZA-DESEN-CURSOR](LIVRARE-ANALIZA-DESEN-CURSOR.md). Ioana a permis ulterior colectarea umană înainte de agent; condiția de la finalul acestui document este înlocuită de noua predare.

Ioana a autorizat verificarea finală și publicarea pe main și codex/ui pe 5 decembrie 2026. Codul verificat include revizia `6b9190e`, laboratorul `630680f`, integrarea Anei `44584bf` și backendul Gabrielei `3facffa`. Nu se rescrie istoricul ramurilor colegelor.

## Pentru Ana și Gabi

Pe branchul propriu, după salvarea lucrului local prin commit:

```bash
git status
git fetch origin
git merge origin/main
```

Păstrați branchul rolului vostru: codex/capture sau codex/backend. Nu faceți reset/force push și nu înlocuiți modificări locale necomise. Dacă apare un conflict de contract, comparați schimbările cu documentul comun înainte de rezolvare.

- Ana: preia noua schemă împreună cu UI-ul. Pointer events sunt acum permise și în loading; au coordonate viewport și metadate obligatorii. Datele desenului și punctului păstrează geometria existentă. Continuarea este B3: o rulare pilot a agentului într-un context nou, apoi auditul instrumentelor.
- Gabi: repornește backendul după preluare. Validatorul citește schema comună și o memorează în proces; serverul vechi poate respinge noile exporturi. Codul Python nu a fost modificat de A, iar noile fixtureuri au trecut testele C. Continuarea este C4: verificarea compatibilității și a provenienței datelor, înainte de calibrare.
- Tokenul operator este local fiecărui server. Nu îl copiați în Git sau în conversații. Configurați CROCO_OPERATOR_TOKEN în procesul care pornește backendul; pașii sunt în README și runbook.

## Ce include versiunea

Traseu full-v1, desen/replay/overlay, text static mai distorsionat, loading cu cerc/X/timeout și capturarea pointerului, export/import, analiză și salvare în SQLite, laborator pentru metadate, baseline/adapted și evaluare separată. În rezultate, filtrul Show events for permite inspectarea probei Loading.

Textul nou are presentation=static-distorted-v2. Loading are pointerCapture=viewport-v1 și moveSampleMinMs=34. Un export vechi fără acești markeri nu dovedește lipsa reacțiilor; datele respective nu erau măsurate. Detaliile sunt în contracts/README.md și LIVRARE-loading-text.md.

Camera/gaze nu sunt implementate. Text/loading au pondere zero. Pragurile și ponderile existente sunt reguli pilot, nu o clasificare validată. Cele trei propuneri Gabi despre sumarul evaluării, lista configurațiilor și pilotul cu aceleași persoane nu sunt incluse.

## Verificarea finală

Verificări reluate înainte de publicare: 147 de teste frontend în 24 de fișiere, typecheck/build, 161 de teste backend și verificarea contractelor (opt fixtureuri valide, șapte negative). Avertismentul Starlette/httpx din dependențe este cunoscut și nu produce eșecuri.

Verificarea în Chrome folosește porturi și SQLite separate de datele personale. Include traseul complet, capturarea pointerului în loading, export offline, analiză/salvare reale, erori de validare, X/timeout, desktop/mobil și laboratorul cu configurații/evaluare pe aceleași sesiuni. Datele sintetice ale acestor teste nu sunt rulări ale agentului sau participanți.

## Înainte de colectarea participanților

1. Confirmați că toate trei aveți aceeași versiune, inclusiv contracts.
2. Faceți un pilot cu agentul în context nou, numai cu capturi de ecran și mouse/tastatură. Auditul include informațiile expuse automat de instrument. Dacă un gest nu poate fi efectuat ori apare informație interzisă, raportați limita; nu fabricați exportul și nu marcați rularea drept conformă.
3. Fixați dispozitivul de intrare și dimensiunea ferestrei/suprafeței. Browserul poate raporta și mouse, și touchpad drept mouse; folosiți aceleași condiții pentru primul lot.
4. Stabiliți ID-urile persoanelor și împărțirea reference/weighting/evaluation. Contractul strict cere minimum două persoane distincte în fiecare set, fără suprapunere, plus rulările de agent necesare.
5. Nu schimbați stimulii sau capturarea în timpul lotului. Analiza poate fi dezvoltată pe reference/weighting; evaluarea rămâne separată până la fixarea regulilor. Sesiunile de dezvoltare nu intră automat în lotul nou.

Colectarea în masă rămâne după pilotul agentului. Documentele de livrare A3/A4 descriu și etapele locale istorice; acest document este ghidul comun de continuare.
