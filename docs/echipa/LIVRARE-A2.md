# Livrare A2: copac, punct, copac și comparație

Rol A, Ioana. Branch `frontend`. A1 a fost publicat pe `main` și `frontend` la `a9e33ca`; copia Desktop este sincronizată cu A1. B2 a fost integrat local până la `d12d2f6`, prin merge `17039cc`, fără modificarea fișierelor Anei.

**Stare:** A2 este implementat, verificat și validat de Ioana pentru publicare pe `main` și `frontend`. Ana și Gabi continuă pe ramurile lor și preiau noul `main` după push.

## Funcționalitate

- Start creează o sesiune `mvp-v1`: tree1 -> tracking -> tree2 -> results. Numai proba curentă este montată. Ambele desene au exact cerința `Draw a tree.`; primul desen nu apare în timpul celui de-al doilea.
- TrackingTrial de la Ana rulează 20 de secunde, cu schimbări de poziție la 7 și 14 secunde. Evenimentele țintei și pointerului rămân în export; nu calculăm indicatori în frontend.
- Toate probele folosesc aceeași geometrie. Pe desktop verificat: 840 x 504 CSS px. Layoutul fixează dimensiunea inițială pentru sesiune. După micșorarea ferestrei, utilizatorul o restaurează înainte de Retry sau următoarea probă. Stop rămâne disponibil.
- Resize, tab ascuns sau întreruperea animației păstrează tentativa invalidă în log. Retry începe o tentativă nouă. Stop închide tentativa deschisă exact o dată și exportă `incomplete`.
- Rezultatele suprapun copacii: verde continuu pentru primul, albastru întrerupt pentru al doilea. Tree 1 și Tree 2 au replay separat cu Play/Pause/Restart și cursor temporal. Schimbarea desenului oprește replay-ul anterior.
- Suprapunerea cere două desene eligibile, cu suprafețe egale. Dacă un import are suprafețe diferite, desenele rămân vizibile separat, cu explicație.
- Import comparison păstrează sesiunea originală. Fiecare are export și detalii proprii: ID, protocol, input și status. Un import invalid nu șterge niciuna. Proveniența importată este neverificată; numele fișierului nu îl etichetează drept agent.
- Importurile `draw-v1` din A1 rămân utilizabile. Fixtureurile sintetice sunt etichetate; nu se încarcă automat.

## Fișiere și interfețe

- App și Start: protocolul live implicit este `mvp-v1`; prop-ul App `protocol="draw-v1"` rămâne pentru testele regresiei A1, fără selector de evitare a probelor în UI.
- `screens/SessionFlow.tsx`: ordinea probelor și dimensiunea comună.
- `screens/TrialFrame.tsx`: lifecycle comun Stop/Retry și integrarea callbackurilor B.
- `screens/Tree.tsx`, `screens/Tracking.tsx`: ecrane pentru componentele Anei, fără duplicarea capturării.
- `results/SessionPanel.tsx`, `Results.tsx`, `TreeOverlay.tsx`: selecția desenului, suprapunere și comparație independentă. Replay și helperii de desen din A1 sunt reutilizați.
- `screens/A2.test.tsx`, adaptări de regresie A1 și stiluri A. Fără dependențe noi, modificări de schema sau API.

## Verificări

- 103 teste frontend trecute, inclusiv componentele reale B sub StrictMode, traseul complet de 20 de secunde pe ceasul de test, retry după tab ascuns, Stop, proveniență și import invalid.
- Typecheck și build de producție trecute.
- Chrome automatizat, ceas real: trei probe cu suprafețe 840 x 504, două salturi ale punctului, primul desen ascuns în proba a doua, suprapunere cu linii separate, replay, exporturi descărcate și reimportate identic.
- Resize în tracking -> Retry indisponibil până la restaurarea ferestrei -> tentativă nouă -> Stop. Exportul păstrează ambele tentative și sesiunea incompletă.
- Comparația și originalul rămân independente după import invalid. Layout verificat la 1365, 390 și 320 px, fără overflow, erori JavaScript sau cereri externe.
- Capturile pentru tracking, suprapunere, comparație și mobil au fost inspectate vizual. Revizie inline pe contract și implementare, fără agenți suplimentari, conform regulii echipei. Textele sunt în engleză și respectă STIL.md.
- Automatizarea folosește locatori DOM, deci este QA tehnic, nu o rulare experimentală a agentului vizual. Exporturile/capturile sunt private în `.work/`, ignorate de Git și excluse din reference/weighting/evaluation.

## Demo local

1. Deschide aplicația, Start session, Start drawing. Desenează copacul 1 și apasă Done.
2. Start tracking. Urmărește punctul cu pointerul timp de 20 de secunde.
3. Start drawing. Desenează copacul 2 și apasă Done.
4. Arată Overlay, apoi Tree 1 și Tree 2 cu Play/Pause/Restart.
5. Export session salvează JSON. Import comparison îl deschide separat; exportarea unei comparații nu înlocuiește originalul.

Serverul de lucru pornește din checkout-ul directorul local al proiectului. Copia Desktop se sincronizează cu A2 publicat și rămâne fallback cât timp se implementează A3.

## Limite și pasul următor

Analiza numerică este încă indisponibilă în UI; integrarea backendului, textul și loading-ul sunt A3. Nu există gaze, scor de umanitate, ponderi adaptive sau rulare reală de agent în această livrare. Replay-ul vizual acoperă desenele; evenimentele tracking sunt în JSON, fără replay animat al punctului.

Datele se păstrează numai în memoria paginii până la export. Suprafața egală și inputMode egal nu elimină diferența mouse/touchpad; păstrați dispozitivul și condițiile documentate. Diferențele dintre desene sunt observații vizuale, nu dovezi că participantul este om. Probele vizuale/motorii obligatorii nu oferă accesibilitate universală.

**Criterii susținute:** calitate prin traseu, validare și JSON verificabil; relevanță/UX prin instrucțiuni și recuperare explicită; originalitate prin două desene libere suprapuse; impact prin format comun păstrat; prezentare printr-un demo local repetabil. Comparația experimentală cu agentul și adaptarea rămân de demonstrat ulterior.
