# Reperul opțional de 30 de secunde

Ioana a aprobat implementarea și publicarea. Lotul nou de colectare folosește **full-v2**. Traseul are aceleași cinci probe, iar ambii copaci folosesc aceeași cerință: "Draw one simple tree." și "Aim for about 30 seconds. Take more time if you need it."

Reperul începe doar la Start drawing. Done poate fi apăsat înainte de 30 de secunde dacă desenul îndeplinește regulile existente. După 30 de secunde apare "Finish when you're ready."; nu se închide proba, nu se anulează linia în curs și nu apare vreo penalizare. Retry resetează reperul. Stop, invalidarea și ieșirea din probă opresc actualizările.

## Date și compatibilitate

- Protocolul separat împiedică amestecarea automată cu full-v1 la calibrare. Păstrați exporturile vechi cu protocolul lor original.
- trialStart conține drawingPresentation=single-tree-soft-30s-v1 și guideTargetMs=30000. Un singur drawingReminder descrie momentul real când apare mesajul; nu înregistrăm tickuri la fiecare secundă.
- [Contractul complet](../../contracts/drawing-guide.md) definește validarea și limitele. Evenimentul este vizibil în jurnal. Formulele și ponderile existente nu sunt modificate.
- UI-ul nou, schemele și backendul trebuie preluate împreună. Un backend vechi respinge full-v2. Nu sunt dependențe noi sau migrări de bază.
- Componentele de desen ale Anei nu sunt rescrise. Wrapperul este în screens/GuidedDrawing.tsx; validatorul Anei și modelele/validatorul Python primesc compatibilitatea comună. Protocolul agentului indică lotul nou full-v2.

## Verificări

- 174 teste frontend trecute, typecheck și build Vite trecute.
- 188 teste backend trecute. Un avertisment Starlette/httpx din dependențele existente, fără erori.
- 3 scheme, 9 enumuri, 3 mapări de câmpuri, 10 fixtureuri valide și 7 negative verificate.
- Testele acoperă trecerea peste 30 secunde cu pointerul apăsat, continuarea liniei, Done devreme, ambii copaci, Retry, cleanup/StrictMode, export/import, evenimente premature/duplicate și separarea cohortelor full-v1/full-v2.
- Chrome real, headless, pe porturi și bază QA separate: mesaj la 30004 ms, continuarea aceleiași linii fără pointerCancel, suprafață nemodificată la apariția mesajului, resetarea reperului la copacul 2, traseu complet, export/import, ambele endpointuri de analiză și salvare explicită. Layout inspectat la 1365 și 320 px, fără overflow orizontal pe mobil sau erori JavaScript. Capturile active folosesc viewportul, deoarece o captură full-page poate redimensiona artificial pagina și invalida corect proba geometrică.
- Backendul local al Ioanei a fost repornit și verificat prin proxy-ul 5173. Cele cinci sesiuni existente sunt identice cu backupul; rulările QA nu au fost salvate în baza lor. Tokenul operator nu este în fișiere sau Git.

## Înainte de colectare

Salvați lucrul local, apoi pe branchul propriu: git fetch origin și git merge origin/main. Reporniți backendul și frontendul; păstrați propriul token operator și baza existentă. Instrucțiunile de pornire sunt în README.

Pe ecranul de început, reîncărcați pagina înainte de primul participant pentru a avea versiunea curentă; exportați/salvați întâi orice sesiune deschisă. Sesiunea nouă trebuie să afișeze cerința de copac simplu și reperul. La rezultate confirmați protocolul full-v2. Păstrați aceleași condiții de dispozitiv și suprafață pentru lot. După fiecare participant: Export session, Save to server, confirmarea salvării și etichetarea Human în Lab cu ID pseudonim și setul stabilit anterior.

Urmați [pașii detaliați de colectare](LIVRARE-ANALIZA-DESEN-CURSOR.md#începerea-colectării-umane). Colectarea umană poate preceda agentul; calibrarea și evaluarea necesită ulterior rulări valide de agent și cohorte suficiente. Nu schimbați din nou instrucțiunile în timpul lotului.

Această livrare susține calitatea prototipului și UX printr-un reper neblocant și date verificabile. Nu dovedește accesibilitate universală, nu impune o durată maximă și nu adaugă un separator validat om/AI. Zoomul desktop rămâne netestat manual, conform deciziei anterioare.
