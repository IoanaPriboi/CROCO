# Scorul fix v3 la finalul sesiunii

Demo local: frontendul obișnuit (npm run dev), backendul pornit și raportul
Gabrielei copiat privat în api/data/behavioral-v3.json. Pe laptopul Ioanei copia
este deja instalată. Nu adăuga raportul în Git. Pe alt laptop, copiază acolo
același JSON sau setează CROCO_V3_REPORT_PATH la calea lui înainte de pornire.

La finalul testului sau la importul unei sesiuni, panoul Your experimental index
apelează POST /api/analyze-v3. Folosește exclusiv faza adapted din raport, fără
recalibrare, etichetare sau salvare automată. Nu cere token Lab. Raportul sursă și
baza SQLite nu sunt modificate. Pentru această copie, configVersion este
behavioral-v3-8437aea9bf9f233f, iar maximul configurat este aproximativ 0.532.

Panoul afișează scorul cu trei zecimale, iar pentru măsurători active lipsă un
interval de valori posibile. Incompatibilitatea protocolului/inputului, sesiunea
incompletă sau configurația indisponibilă nu devin zero sau verdict AI. Un scor
zero nu dovedește umanitatea. Ponderea și formulele sunt cele publicate în v3.

Nu există prag validat human/AI, deci nu afișăm bifă verde sau X roșu ca verdict.
Pooling-ul din raport este păstrat; nu separă efectele ecranului de participanți.
Probele, exportul și rezultatele vizuale funcționează și dacă backendul lipsește.

Site-ul Netlify de colectare nu este modificat. Pentru demo folosiți aplicația
locală la http://127.0.0.1:5173. Buildul collection nu face aceste cereri API.

## Contract

POST /api/analyze-v3 primește Session validat și întoarce FixedIndexResult:
sessionId, analysisVersion, configVersion, phase=adapted, pooledSurfaces,
maximumIndex și score (BehavioralScore). Schema: contracts/fixed-index-v3.schema.json.
Nu transmite în răspuns înregistrările, etichetele sau grupurile din raport.
Configurație absentă/nevalidă: 503. Protocol/input incompatibil: 422.
Nu modifică /api/analyze sau configurațiile Lab.

Verificări: teste pentru lipsa recalibrării/salvării, raport nemodificat,
configurație indisponibilă, sesiune incompatibilă/incompletă; UI pentru zero,
intervale, offline/retry și răspuns întârziat. Schema, TypeScript și build.
Criterii susținute: calitatea prototipului, UX și prezentare printr-un rezultat
real, calculat și explicabil. Nu susține o detecție generală validată.

Verificat pe laptopul Ioanei: 253 teste backend trecute; suita frontend a avut
un test cu răspuns HTTP mock reutilizat, corectat, apoi toate cele patru teste
ale panoului au trecut (celelalte 198 trecuseră). TypeScript și build au trecut.
Chrome, backend real: o sesiune umană importată a primit 0.12272727272727271,
identic cu raportul sursă, afișat 0.123. Fără cereri de salvare sau recalibrare;
capturi desktop și mobil inspectate. Cele șase sesiuni locale au fost păstrate
la restart, cu backup.
