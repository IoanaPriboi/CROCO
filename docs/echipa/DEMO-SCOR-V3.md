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

Panoul folosește un prag exploratoriu fix de 0.3590909090909091, calculat numai
din setul de ponderare. [Metoda, limitele și predarea](PRAG-DEMO.md).
Verde: scorul sau întregul interval este cel mult pragul. Roșu: scorul sau
întregul interval este strict peste prag. Dacă intervalul traversează pragul,
rezultatul este neconcludent. Comparația nu este un verdict human/AI.
Folosim valorile exacte, nu scorurile rotunjite. Un rezultat parțial poate fi
verde/roșu doar dacă lipsa indicatorilor nu poate schimba partea pragului.
Mesajele principale sunt Human-like behavior (verde), Automation-like behavior
(roșu) și Inconclusive result (neutru), cu Experimental classification dedesubt.
Scorul, intervalul parțial, acoperirea și explicațiile rămân la About this score,
închis inițial. Incompatibilitatea protocolului/inputului, sesiunea
incompletă sau configurația indisponibilă nu devin zero sau verdict AI. Un scor
zero nu dovedește umanitatea. Ponderea și formulele sunt cele publicate în v3.

Nu există prag validat human/AI; pictogramele descriu comparația, nu identitatea.
Pooling-ul din raport este păstrat; nu separă efectele ecranului de participanți.
Probele, exportul și rezultatele vizuale funcționează și dacă backendul lipsește.

Scorul și mesajul verde/roșu sunt disponibile și pe Netlify, prin backendul Render.
Adresele și verificările sunt în [SCOR-ONLINE](SCOR-ONLINE.md).
Demo-ul local continuă să funcționeze cu backendul pornit și raportul instalat.
Buildul collection rămâne alternativa fără API și fără scor; nu este buildul
publicat acum pe site.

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

Actualizarea mesajului de rezultat: toate cele șase teste ale panoului, TypeScript
și build au trecut. Chrome a verificat cele trei stări, detaliile închise inițial
și lipsa depășirii orizontale pe mobil, cu răspunsuri sintetice exclusiv pentru QA.
Capturile verde, roșu și mobil au fost inspectate. Formulele nu au fost modificate.

Verificare înainte de publicare: 204 teste frontend trecute, TypeScript și
buildurile production/collection trecute. Ana și Gabi pot prelua main;
configurația privată rămâne de instalat local conform pașilor de mai sus.
