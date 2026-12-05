# Integrare Gabi: text v4 și pregătirea colectării

## Revizie curentă: caractere de 6-8px

La cererea ulterioară a Ioanei, textul folosește markerul
static-distorted-v5-6to8px-seeded: două caractere de 6px, două de 7px și două
de 8px, amestecate determinist din seed. Codul rămâne cel generat de Gabi;
dimensiunile nu se schimbă în timpul tastării. textFontSizesFor este exportat
din screens/textCode.ts; textDisplayState înregistrează dimensiunile CSS
efective în textCharacterFontSizesCssPx, în ordinea caracterelor.

Verificări ale reviziei: 193 teste frontend trecute, TypeScript și ambele builduri
trecute, traseu complet în Chrome cu export/reimport identic și mărire simulată
înregistrată. Fonturile efective măsurate au fost 8,7,8,6,6,7px în sesiunea QA.
Analyze, drawing-analysis și salvarea au acceptat noul export într-o bază
temporară separată; exporturile anterioare sunt încă acceptate. Formulele și
backendul nu se schimbă. Contractul exact este în contracts/text-display.md.
Aceasta susține calitatea datelor și UX; nu adaugă un semnal de clasificare.

Publicat pe main și codex/ui în ef3f3fb, deploy Netlify
6b149e3c4c5c01a3a67f11fd. Toate cele cinci fișiere publice sunt identice prin
SHA256 cu buildul verificat în Chrome. Backendul nu necesită schimbări sau restart
pentru această revizie a prezentării.

## Livrarea anterioară de 5px

Data: 6 decembrie 2026. A a preluat fără conflicte origin/codex/backend la
e5a214b, care include 005da07 (text) și 2b6c7ef (C4). Codul Gabrielei este
păstrat. Ioana a confirmat explicit fontul de 5px după inspecția capturii din browser.

Publicat pe main și codex/ui în e23f40b. Buildul collection este publicat pe
Netlify în deploy-ul 6b149bf7270c48294fbb9c65. Verificarea domeniului public a
trecut: cinci probe, text 5px cu markerul v4, mărire simulată înregistrată,
export full-v3 și reimport identic, zero cereri API și zero erori JavaScript.

## Comportament și date

- Protocolul live rămâne full-v3, cu mișcarea randomizată a punctului.
- Textul are marker static-distorted-v4-5px-seeded și șase caractere derivate din
  challengeSeed. Fontul măsurat în browser și export este 5 CSS px.
- Orice răspuns nevid este acceptat. Nu sunt exportate caracterele introduse.
  Textul, zoomul și loading-ul au în continuare pondere zero.
- Comparați reacțiile la text numai între sesiuni cu același marker de prezentare.
  Exporturile vechi rămân valide; nu le rescrieți protocolul sau markerii.
- Backendul validează o singură dată corpuri identice pentru analyze,
  drawing-analysis și salvare. Cache-ul ține cel mult 16 sesiuni în memoria
  procesului; analiza nu le persistă în SQLite. Numai salvarea explicită o face.
- api/scripts/collect.py oferă check, upload și backup. Upload nu atribuie
  etichete și nu inventează proveniența; operatorul le stabilește în Lab.

## Verificări

- Frontend: 193 teste în 31 de fișiere, toate trecute.
- Backend: 211 teste trecute, cu baze temporare. Rămâne avertismentul existent
  de depreciere Starlette/httpx.
- TypeScript, build normal și build collection: trecute.
- Contracte: 3 scheme, 9 enumuri, 3 mapări, 10 fixtureuri valide și 7 respinse.
- Chrome pe build collection: toate cele cinci probe, export full-v3 și reimport
  identic, zero cereri API și zero erori JavaScript. Captură la zoom normal inspectată.
- Mărire simulată prin Chrome DevTools Protocol: visualScale=3 este înregistrat
  în resize. Nu raportăm această probă drept test manual Ctrl+plus sau test pe telefon.
- Exportul QA nou trece analyze, drawing-analysis și PUT într-o bază temporară.
  Validarea a fost executată o singură dată pentru cele trei corpuri identice.
  Toți cei trei indicatori sunt disponibili. Exportul anterior este încă acceptat.
- Niciun export QA nu intră în datele participanților sau în Git. Testele folosesc
  acces DOM și nu constituie sesiuni valide ale unui agent screen-only.

## Preluare și publicare

Ana și Gabi salvează lucrul propriu, apoi rulează git fetch origin și
git merge origin/main pe branchul propriu. Backendul trebuie repornit pentru
cache-ul și validarea noi. Baza existentă nu trebuie ștearsă.

Netlify primește doar web/dist-collection/, reconstruit cu npm run build:collection.
Backendul și Lab rămân locale. Site-ul este https://croco-aingels.netlify.app/.

Corecție pentru Gabi în docs/backend-runbook.md, secțiunea Data collection:
înlocuiește protocolul live full-v2 cu full-v3 în Setup 1, exemplul de cohortă
din Setup 4 și Agent runs. Protocoalele vechi rămân separate. Până la actualizarea
runbook-ului, folosiți protocolul și pașii curenți din COLECTARE-ONLINE.md.

## Limite și dovezi pentru jurizare

Fontul de 5px este greu de citit chiar și pentru unii utilizatori fără dizabilități
vizuale. Alegerea lui nu demonstrează accesibilitate universală sau detecție AI.
Agenții pot folosi zoom; lipsa zoomului nu este un semnal de bot.
Suprafețele geometrice trebuie să rămână compatibile pentru calibrare.

Calitate și UX: traseu complet, export/import, compatibilitate și validare verificate.
Relevanță și originalitate: cod diferit pe sesiune și observații explicite, fără
verdict inventat. Impact: script de centralizare și backup. Prezentare: dovezi
reproductibile și limite explicate, fără promisiunea unui punctaj maxim.
