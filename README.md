# CROCO

**Challenge-Response Observation for Classifying Operators**

*Human or AI?*

**AI evolves. Verification adapts.**

## For judges: open the demo

**[Open CROCO](https://croco-aingels.netlify.app/)**. No installation, account,
API key or team laptop is required. Use a desktop/laptop with a mouse or trackpad
to receive a score compatible with the current reference data.

1. Click **Start session** and follow the instructions: draw a tree, track the
   moving dot, draw a second tree, copy the text and complete the loading screen.
2. Read **Your result**, compare the drawings and replay the recorded strokes.
   **About this score** explains the experimental index and demo threshold.
3. Use **Export session** before refreshing or closing the page if you want to
   keep the recording. The hosted application does not save sessions.

The first score request after inactivity may take around a minute while the
hosted backend starts. If needed, use **Retry score**. Green/red describes an
exploratory comparison, not a verified human/AI identity; overlapping score
bounds remain inconclusive. Touch/pen input is not calibrated for scoring.

**[Judge's guide: local setup, demo steps and troubleshooting](docs/JUDGES.md)**
includes copy-ready Windows and macOS/Linux commands. The frozen scoring
configuration is included in this repository; private participant files are
not needed. The team development notes below are optional for trying the demo.

**[Open CROCO Reflex](https://croco-aingels.netlify.app/reflex/)** to try the
separate experimental reaction-time prototype. It runs in the browser, exports
its own JSON format and does not contribute to the main CROCO score.
[Local Reflex setup](demo/agent/reflex/README.md).

## Context și documentația echipei

Prototip experimental pentru Hackathon 2080. Comparăm interacțiunile unor oameni și ale unui agent care vede doar ecranul; explorăm cum se schimbă utilitatea probelor când agentul învață strategia.

**Versiune comună A3/A4 cu analiza descriptivă a desenului, captura cursorului pe toate probele și observarea afișării textului.** Extensia este autorizată de Ioana pentru publicare după auditul datelor. Corecția Anei pentru tracking și protocolul agentului sunt integrate din `44584bf`; backendul Gabrielei rămâne baza analizei și a laboratorului. Rezultatele păstrează suprapunerea, replay-ul și comparația importată. Datele rămân în memorie până la export sau salvare explicită; analiza singură nu le salvează. Interfața este în engleză; ghidurile echipei sunt în română, instrucțiunile tehnice și contractele în engleză. **Ana și Gabi: începeți cu [predarea curentă și pașii de colectare](docs/echipa/LIVRARE-ANALIZA-DESEN-CURSOR.md).** [Predarea A4](docs/echipa/LIVRARE-A4.md), [predarea A3](docs/echipa/LIVRARE-A3.md), [versiunea A2](docs/echipa/LIVRARE-A2.md).

## Începe aici

Demo local: [scorul v3 la finalul sesiunii, cu configurație fixă](docs/echipa/DEMO-SCOR-V3.md).

Scor online: [Netlify conectat la backendul Render, setări și verificări](docs/echipa/SCOR-ONLINE.md).
Disponibil pe https://croco-aingels.netlify.app/ cu configurația fixă v3.

Analiza curentă este v3, unificată cu cei 11 indicatori ai Gabrielei.
[Pașii pentru Gabi și diferențele față de rapoartele vechi](docs/echipa/LIVRARE-INDEX-UNIFICAT.md).


Integrarea curentă include [modificările Gabrielei și verificările finale](docs/echipa/LIVRARE-INTEGRARE-TEXT-C4.md): text de 6-8px cu cod derivat din seed, cache pentru validarea backendului și scriptul de colectare. Revizia ulterioară cerută de Ioana mărește caracterele la 6-8px; detalii în contracts/text-display.md.

Actualizare aprobată pentru publicare: `full-v3` introduce un traseu al punctului variabil
pe sesiune și reîncercare, cu două salturi la momente variabile și limite fixe de
mișcare. [Contractul](contracts/random-tracking.md) și
[predarea pentru Ana și Gabi](docs/echipa/LIVRARE-PUNCT-RANDOM.md).
Sesiunile `full-v2` rămân importabile, dar nu se amestecă la calibrare cu `full-v3`.

1. Citește [contextul și deciziile](docs/CONTEXT.md) și [obiectivul pentru ora 18:00](docs/DEMO-18.md).
2. Alegeți o singură persoană pentru fiecare rol. Fiecare lucrează într-un clone separat și urmează pașii din START-ul său.
3. Citiți [regulile proiectului](AGENTS.md) și [modul de lucru Git](CONTRIBUTING.md).
4. [Contractul comun](contracts/README.md) există deja. A începe A0 (baza frontend); B începe B0 (recorder/validare), C începe C0/C1 (modele/analiză). B așteaptă A0 numai pentru rularea testelor frontend. Nu creați trei aplicații.

**Ce urmăriți:** fiecare lucrează din propriul START, în ordinea taskurilor și cu checkboxurile de acolo. Înainte de primul task citește și AGENTS.md, [criteriile de jurizare](docs/CRITERII-DE-JURIZARE.md), [regulile de stil](docs/STIL.md) și contractul comun. Planul lung este pentru ordinea integrării, nu un al doilea set de taskuri de executat separat.

| Rol | Responsabilitate | Instrucțiuni |
|---|---|---|
| A - Ioana | Interfață, rezultate vizuale, integrare | [START A](docs/echipa/START-A-interfata.md) |
| B - Ana | Canvas, evenimente, punct, agent | [START B](docs/echipa/START-B-capturare-agent.md) |
| C - Gabi | Backend, indicatori, date, ponderi | [START C](docs/echipa/START-C-backend-analiza.md) |

## Documentele de referință

- [Specificația curentă](docs/planning/specs/2026-12-05-hackathon-mvp-paralel-design.md)
- [Planul comun pe 15 ore și ordinea integrării](docs/planning/plans/2026-12-05-hackathon-mvp-paralel.md)
- [Contracte: tipuri, evenimente, componente și API](contracts/README.md)
- [Formulele exacte pentru C](contracts/features.md)
- [Analiza descriptivă a desenului](contracts/drawing-analysis.md) și [inventarul datelor și redundanța](contracts/data-inventory.md)
- [Exemple sintetice și verificarea contractelor](contracts/examples/README.md)
- [Pași de continuare și template de predare](docs/echipa/HANDOFF.md)
- [Taskboard pentru primul demo](docs/DEMO-18.md)
- [Cele cinci criterii de jurizare și dovezile necesare](docs/CRITERII-DE-JURIZARE.md)
- [Regulile comune de stil pentru texte](docs/STIL.md)
- [Identitatea vizuală: logo, mascotă și utilizarea lor](docs/IDENTITATE-VIZUALA.md)

Traseul curent (`full-v3`): copac 1 -> punct -> copac 2 -> text static distorsionat -> loading cu cerc și X -> rezultate. Ambii copaci cer un singur copac simplu și au un reper de 30 de secunde de la Start drawing. La expirare apare "Finish when you're ready."; desenul continuă până la Done, fără penalizare. [Contractul reperului](contracts/drawing-guide.md). Camera rămâne extensie opțională ulterioară. Importurile `draw-v1`, `mvp-v1`, `full-v1` și `full-v2` rămân utilizabile; fiecare protocol are calibrare separată. Nu există un verdict human/AI; fără calibrare compatibilă, backendul întoarce indicatorii disponibili și index null.

Rezultatele sunt experimentale: răbdarea, desenul sau privirea nu dovedesc singure că participantul este om. Nu prezentăm un scor drept probabilitate validată și nu pretindem accesibilitate universală.

## Pornirea frontendului

Pentru demo-ul cu scor online folosiți linkul de la începutul README-ului.
Opțional, pentru colectare fără scor, varianta fără backend se construiește cu
`npm run build:collection` din `web/`. Se publică numai `web/dist-collection/`.
Participanții exportă JSON, iar operatorii importă și etichetează local.
[Pașii de publicare și colectare prin fișiere](docs/echipa/COLECTARE-ONLINE.md).

Necesită Node compatibil cu dependențele: 22.22.2+ din seria 22, 24.15.0+ din seria 24 sau 26+. Verificat pe Node 24.22.1 și npm 11.19.1. Din rădăcina repository-ului:

```bash
cd web
npm ci
npm run dev
```

Deschide http://127.0.0.1:5173. Portul este fix: dacă este ocupat, Vite raportează eroare în loc să aleagă altul. Oprește serverul propriu cu Ctrl+C. Traseul și exportul funcționează fără chei, cameră sau backend. Analiza și salvarea cer backendul pornit separat.

Comenzi de verificare, din `web/`:

```bash
npm run test -- --run
npm run typecheck
npm run build
```

`npm run test` pornește modul watch. Build include typecheck și produce `web/dist/`; `npm run preview` servește buildul pe portul 4173. Proxy-ul `/api` către `http://127.0.0.1:8000` este configurat pentru **serverul de dezvoltare**. Pentru demo-ul A3 folosiți `npm run dev`, împreună cu backendul.

## Pornirea backendului

Într-un al doilea terminal, din rădăcina repository-ului (PowerShell):

```powershell
python -m venv api/.venv
api/.venv/Scripts/python.exe -m pip install -e "./api[dev]"
$env:CROCO_V3_REPORT_PATH = (Resolve-Path 'api/config/behavioral-v3.public.json').Path
cd api
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Instalarea se face o dată. Într-un terminal nou setați din nou CROCO_V3_REPORT_PATH,
apoi porniți uvicorn. Variabila de mai sus folosește configurația agregată din repo
pentru scorul v3, fără raportul privat. Pașii compleți sunt în [ghidul pentru jurați](docs/JUDGES.md).
Configurarea laboratorului este în [runbook-ul Gabrielei](docs/backend-runbook.md).
Verificarea backendului: din `api/`, `.venv/Scripts/python.exe -m pytest -q`.
Integrarea A3 a fost verificată și pe Python 3.14.3.

La rezultate, analiza pornește automat. `Save to server` salvează explicit în SQLite (`api/data/croco.sqlite3`, ignorat de Git); nu este necesar token operator. Pentru un server oprit, păstrați exportul și folosiți `Retry analysis` după pornire.

## Laboratorul A4

Extensia nouă: `Lab > Expanded index` compară ritmul desenării, construcția
traseului, forma și ordinea celor doi copaci, plus urmărirea țintei. Selecția
factorilor și ponderile sunt calculate în Python din reference/weighting;
evaluation este afișat separat ca reanaliză exploratorie. Formulele vechi nu sunt
înlocuite sau activate implicit. Gabi poate rula aceeași analiză pe SQLite local
și trimite numai raportul JSON, care se deschide prin `Open expanded report`.
Pași exacți: [predarea indexului unificat v3](docs/echipa/LIVRARE-INDEX-UNIFICAT.md).

Butonul `Lab` apare pe început și rezultate, niciodată în timpul unei probe. La revenire, sesiunea și comparația importată sunt păstrate, iar analiza este actualizată.

Revizia curentă păstrează apăsările/mișcările pointerului și zona interacțiunii din loading și adaugă `cursorSample` la interval nominal de 50 ms pe fiecare probă activă, inclusiv între trasări. În rezultate, `Session details and events` filtrează proba și canalul. Textul static distorsionat are caractere de 6-8 CSS px, marker `static-distorted-v5-6to8px-seeded`, cu un cod de șase caractere derivat din challengeSeed și observarea schimbărilor de afișare. Zoomul nu este dovadă de umanitate. Mărirea simulată prin Chrome a fost verificată; aceasta nu înlocuiește o verificare manuală a zoomului desktop. `Analyze drawing process` oferă măsurători descriptive Python, fără ponderi noi. Sesiunile vechi rămân valide; lipsa unui canal înseamnă nemăsurat, nu lipsa reacției. [Predarea curentă](docs/echipa/LIVRARE-INTEGRARE-TEXT-C4.md).

Laboratorul cere un token operator configurat în procesul backendului. Un server pornit fără `CROCO_OPERATOR_TOKEN` răspunde cu 503; acesta este comportamentul intenționat. Configurați tokenul înainte de pornire, conform [runbook-ului backend](docs/backend-runbook.md). Nu trimiteți tokenul în chat sau în Git. Pentru introducere fără afișarea valorii în terminal, din `api/`, după oprirea backendului anterior:

```powershell
$crocoOperatorSecret = Read-Host "Choose an operator token, then enter the same value in CROCO Lab" -AsSecureString
$env:CROCO_OPERATOR_TOKEN = [System.Net.NetworkCredential]::new('', $crocoOperatorSecret).Password
try {
    .venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
} finally {
    Remove-Item Env:CROCO_OPERATOR_TOKEN -ErrorAction SilentlyContinue
    $crocoOperatorSecret.Dispose()
}
```

1. În `Lab`, introduceți același token și apăsați `Connect`. Tokenul rămâne numai în memoria interfeței până la Disconnect, ieșirea din laborator sau refresh.
2. În `Sessions`, etichetați sesiunile salvate cu participant/run group, human/agentNormal/agentInformed și reference/weighting/evaluation. Auditul agenților se confirmă explicit. Selectați sesiunile dorite; etichetele nu sunt deduse din numele fișierului.
3. În `Calibration`, `Create baseline` folosește selecțiile reference și human/normal weighting. `Create adapted` păstrează sursele baseline-ului ales și adaugă numai informed weighting selectate. Fiecare creare salvează și activează ultima configurație compatibilă pe server; interfața explică acest efect înaintea acțiunii.
4. În `Evaluation`, evaluați versiunea explicită sau comparați baseline/adapted pe exact aceleași sesiuni selectate din evaluation. Pentru o versiune salvată anterior puteți introduce ID-ul cunoscut. Nu modificați fitting-ul în funcție de rezultatele evaluării.

Lista configurațiilor din UI conține numai ce a fost creat în vizita curentă; endpointul propus pentru listarea configurațiilor salvate nu există încă. Counts/F/D din tabel sunt datele de ponderare, nu o validare independentă. Evaluarea afișează rezultatele individuale returnate de Python. Nu există mod pilot cu aceleași persoane în mai multe seturi: contractul actual cere cel puțin șase persoane distincte în total și rulările de agent specificate în runbook. Cu date insuficiente, nu inventăm ponderi.

**Pentru Ana și Gabi:** urmați [predarea curentă](docs/echipa/LIVRARE-ANALIZA-DESEN-CURSOR.md). Salvați lucrul propriu, preluați main și reporniți UI și backendul din aceeași versiune. Colectarea umană poate începe înainte de agent; calibrarea și evaluarea necesită ulterior rulări valide și date suficiente. `web/src/contracts.ts` reexportă tipurile existente; nu creați alte declarații Session sau alt proiect frontend.

## Verificarea contractelor

Din rădăcina repository-ului, într-un mediu Python:

```bash
python -m pip install -r contracts/requirements-dev.txt
python contracts/check_contracts.py
```

Verifică schemele și exemplele publicate; testele frontend rulează separat prin npm. B și C verifică ulterior aceleași fixtureuri cu implementările proprii.
