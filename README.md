# CROCO

**Challenge-Response Observation for Classifying Operators**

*Human or AI?*

**AI evolves. Verification adapts.**

Prototip experimental pentru Hackathon 2080. Comparăm interacțiunile unor oameni și ale unui agent care vede doar ecranul; explorăm cum se schimbă utilitatea probelor când agentul învață strategia.

**Stare actuală: A2 publicat (`80bca3f`), A3 implementat local pentru validarea Ioanei înainte de push.** A3 adaugă textul static, loading-ul cu X și backendul Gabrielei pentru analiză și salvare. Rezultatele păstrează suprapunerea, replay-ul și comparația importată. Datele rămân în memorie până la export sau salvare explicită pe server; analiza singură nu le salvează. Interfața este în engleză; ghidurile echipei sunt în română, prompturile și contractele tehnice în engleză. [Predarea A3](docs/echipa/LIVRARE-A3.md), [versiunea A2](docs/echipa/LIVRARE-A2.md).

## Începe aici

1. Citește [contextul și deciziile](docs/CONTEXT.md) și [obiectivul pentru ora 18:00](docs/DEMO-18.md).
2. Alegeți o singură persoană pentru fiecare rol. Fiecare deschide propriul clone în asistent și copiază **Promptul de pornire** din START-ul său. AI-ul scrie codul; voi verificați livrările.
3. Citiți [regulile pentru AI](AGENTS.md) și [modul de lucru Git](CONTRIBUTING.md).
4. [Contractul comun](contracts/README.md) există deja. A începe A0 (baza frontend); B începe B0 (recorder/validare), C începe C0/C1 (modele/analiză). B așteaptă A0 numai pentru rularea testelor frontend. Nu creați trei aplicații.

**Ce urmăriți:** fiecare lucrează din propriul START, în ordinea taskurilor și cu checkboxurile de acolo. Înainte de primul task citește și AGENTS.md, [criteriile de jurizare](docs/CRITERII-DE-JURIZARE.md), [regulile de stil](docs/STIL.md) și contractul comun. Planul lung este pentru ordinea integrării, nu un al doilea set de taskuri de executat separat.

| Rol | Responsabilitate | Instrucțiuni | Branch |
|---|---|---|---|
| A - Ioana | Interfață, rezultate vizuale, integrare | [START A](docs/echipa/START-A-interfata.md) | `codex/ui` |
| B - Ana | Canvas, evenimente, punct, agent | [START B](docs/echipa/START-B-capturare-agent.md) | `codex/capture` |
| C - Gabi | Backend, indicatori, date, ponderi | [START C](docs/echipa/START-C-backend-analiza.md) | `codex/backend` |

## Documentele de referință

- [Specificația curentă](docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md)
- [Planul comun pe 15 ore și ordinea integrării](docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md)
- [Contracte: tipuri, evenimente, componente și API](contracts/README.md)
- [Formulele exacte pentru C](contracts/features.md)
- [Exemple sintetice și verificarea contractelor](contracts/examples/README.md)
- [Prompturi de continuare și template de predare](docs/echipa/HANDOFF.md)
- [Taskboard pentru primul demo](docs/DEMO-18.md)
- [Cele cinci criterii de jurizare și dovezile necesare](docs/CRITERII-DE-JURIZARE.md)
- [Regulile comune de stil pentru texte](docs/STIL.md)
- [Identitatea vizuală: logo, mascotă și utilizarea lor](docs/IDENTITATE-VIZUALA.md)

Traseul A3 (`full-v1`): copac 1 -> punct -> copac 2 -> text static distorsionat -> loading cu cerc și X -> rezultate. Camera rămâne extensie opțională ulterioară. Importurile `draw-v1` și `mvp-v1` rămân utilizabile. Nu există un verdict human/AI; fără calibrare compatibilă, backendul întoarce indicatorii disponibili și index null.

Rezultatele sunt experimentale: răbdarea, desenul sau privirea nu dovedesc singure că participantul este om. Nu prezentăm un scor drept probabilitate validată și nu pretindem accesibilitate universală.

## Pornirea frontendului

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
cd api
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Instalarea se face o dată. La reluare sunt suficiente `cd api` și comanda uvicorn. Configurarea completă, inclusiv comenzile pentru alte sisteme, este în [runbook-ul Gabrielei](docs/backend-runbook.md). Verificarea backendului: din `api/`, `.venv/Scripts/python.exe -m pytest -q`. Integrarea A3 a fost verificată și pe Python 3.14.3.

La rezultate, analiza pornește automat. `Save to server` salvează explicit în SQLite (`api/data/croco.sqlite3`, ignorat de Git); nu este necesar token operator. Pentru un server oprit, păstrați exportul și folosiți `Retry analysis` după pornire. Laboratorul cu etichetare și ponderi este A4.

**Pentru Ana și Gabi:** vedeți [livrarea A0](docs/echipa/LIVRARE-A0.md). Salvați lucrul propriu, preluați main și continuați taskurile din propriul START. `web/src/contracts.ts` reexportă tipurile existente; nu creați alte declarații Session sau alt proiect frontend.

## Verificarea contractelor

Din rădăcina repository-ului, într-un mediu Python:

```bash
python -m pip install -r contracts/requirements-dev.txt
python contracts/check_contracts.py
```

Verifică schemele și exemplele publicate; testele frontend rulează separat prin npm. B și C verifică ulterior aceleași fixtureuri cu implementările proprii.
