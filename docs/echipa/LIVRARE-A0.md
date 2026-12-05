# Livrare A0 pentru Ioana, Ana și Gabi

**Rol:** A, Ioana. **Branch:** codex/ui; baza se integrează pe main. **Stare:** scaffold comun verificat, pregătit pentru B0/B1 și C0/C1. Identificatorul commitului se obține cu `git log -1 --oneline` după sincronizare.

## Ce există

- Un singur frontend React/TypeScript/Vite în web, cu dependențe exacte și package-lock.json.
- Comenzi dev, test, typecheck, build și preview. Vitest folosește jsdom, Testing Library și cleanup după fiecare test.
- Ajv 2020-12 + ajv-formats disponibile pentru validatorul Anei; importul JSON din contracts este verificat.
- Reexportul `web/src/contracts.ts` și două funcții pure în `web/src/screens/flow.ts`: `trialsForProtocol(protocolId)` și `nextTrial(protocolId,current,outcome)`.
- Ecran CROCO în engleză, cu starea `Challenges are not available in this preview yet.` Start session este dezactivat până la B1; nu se colectează date.
- Dev server pe 127.0.0.1:5173, strictPort, proxy /api către 127.0.0.1:8000. Nu sunt necesare fișiere .env.

## Verificări efectuate

- 18 teste frontend trecute: ordine pentru patru protocoale, tranziții valide, retry la invalid inclusiv ultima probă, trial/protocol incompatibil, stare imuabilă, shell și import/schema comună.
- Typecheck și build de producție trecute pe Node 24.22.1 / npm 11.19.1.
- Browser Chrome: desktop 1365px, mobil 390px/320px, fără overflow orizontal; deschiderea/închiderea explicației din tastatură, Start dezactivat, fără erori JavaScript sau cereri externe.
- Stil: fără emoji, liniuțe lungi sau simboluri decorative în texte; contrast/focus vizibil și layout responsive.

## Completare: identitatea vizuală aprobată

Cele două imagini selectate de Ioana sunt în `web/src/assets/`: logo-ul cu ochi pentru antet și crocodilul hibrid pentru intro. Paleta, formele, proprietatea fișierelor și utilizarea lor în ecranele viitoare sunt documentate în [IDENTITATE-VIZUALA](../IDENTITATE-VIZUALA.md). Contractele și comportamentul A0 rămân aceleași; nu este necesară nicio dependență nouă.

Revizuire după feedback: logo-ul cu scris are pupilă pătrată simplă. Intro-ul este compact, pe o singură coloană, cu o acțiune principală și detalii extensibile. Panoul de prezentare și lista numerotată au fost eliminate.

După aplicarea identității: 18 teste, typecheck și build trecute; Chrome verificat la 1365px, 760px, 390px și 320px, cu imagini încărcate în proporțiile originale, fără overflow, erori JavaScript sau cereri externe. Navigarea la explicații din tastatură funcționează. Criterii susținute: UX, originalitate vizuală și prezentare, cu layout funcțional pe desktop și mobil.

## Ana: cum continui

În clone-ul propriu, pe codex/capture, salvează întâi orice schimbări printr-un commit. Apoi:

```bash
git fetch origin
git merge origin/main
cd web
npm ci
npm run test -- --run
```

Continuă B0/B1. Creează fișierele tale în src/capture și src/probes; nu trebuie să existe deja directoare goale în Git. Importează tipurile din `../contracts`. Testele tale pot fi `.test.ts` sau `.test.tsx`, lângă implementare. Testing Library și matcher-ele jest-dom sunt configurate. Nu modifica App, flow, package.json sau lockfile; cere-i Ioanei dependențele lipsă.

## Gabi: cum continui

În clone-ul propriu, pe codex/backend, salvează lucrul și preia main cu aceleași comenzi Git. Continuă C0/C1 din START-C; instalarea frontendului nu este obligatorie pentru backend. Session, AnalysisResult și fixtureurile din contracts nu au fost schimbate de A0. API-ul țintă pentru integrare rămâne 127.0.0.1:8000, rutele încep cu /api.

## Limite și următoarea integrare

Nu există încă recorder, canvas, tracking, rezultate de sesiune sau server. Sunt modulele următoare, nu erori ascunse ale demo-ului. A1 poate conecta createRecorder, DrawingCanvas și import/export după livrarea Anei. Ana/Gabi folosesc în continuare propriul START, fără a reimplementa scaffoldul.

**Criterii susținute acum:** calitate (build/test reproductibil), UX/prezentare (stare clară, tastatură și mobil), impact tehnic (module și contract comun). Originalitatea și adaptarea se vor demonstra cu probele și datele reale, nu doar cu acest ecran.
