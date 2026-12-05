# CROCO - parallel MVP Implementation Plan

> **For agentic workers:** Follow your assigned START file task-by-task. If available, use superpowers:executing-plans for inline implementation. There are three human owners with their own assistants; do not spawn additional agents or duplicate another owner's module. Checkboxes track verified completion.

**Goal:** Livrăm incremental un traseu om-agent în 15 ore, cu primul checkpoint pentru mentori la 18:00.

**Architecture:** Frontend React independent de server pentru probe/export/redare. Backend Python pentru indicatori, salvare și ponderi. Contract comun publicat înainte de cod; camera este extensia finală.

**Tech Stack:** React, TypeScript, Vite, Canvas/Pointer Events; FastAPI, Pydantic, SQLite; Vitest și pytest. WebGazer numai dacă trece gate-ul B4.

**Spec:** [Specificația curentă](../specs/2026-12-05-hackathon-mvp-paralel-design.md).

## Sursele de adevăr și ordinea de citire

Acest document este calendarul comun, nu o copie a taskurilor. Versiunea anterioară cu interfețe încorporate a fost înlocuită de fișiere executabile/verificabile, pentru a evita contradicțiile.

1. [README](../../../README.md), [AGENTS](../../../AGENTS.md), [checkpointul 18:00](../../DEMO-18.md).
2. [Contractul comun](../../../contracts/README.md) și [types.ts](../../../contracts/types.ts). Schemele și fixtureurile sunt deja în repository.
3. [START A](../../echipa/START-A-interfata.md), [START B](../../echipa/START-B-capturare-agent.md) sau [START C](../../echipa/START-C-backend-analiza.md), numai pentru rolul vostru.
4. C citește și [formulele](../../../contracts/features.md); toate folosesc [HANDOFF](../../echipa/HANDOFF.md).
5. Toate aplică [criteriile de jurizare](../../CRITERII-DE-JURIZARE.md) și [regulile de stil](../../STIL.md) la fiecare livrare. START-ul propriu rămâne lista zilnică de lucru.

Instrucțiunile de produs explicite ale utilizatorului au prioritate. Pentru detalii de implementare, contractul publicat este autoritatea; taskurile consumă contractul. Dacă apare o contradicție, raportați exact câmpul, nu inventați două implementări.

## Global Constraints

- Interfață în engleză; CROCO - Human or AI? - AI evolves. Verification adapts.
- Texte simple, fără emoji, liniuțe lungi sau simboluri decorative; se păstrează diacriticele și notația tehnică necesară.
- Fiecare livrare susține explicit criteriile de calitate, relevanță/UX, originalitate, impact și prezentare, cu dovezi și fără promisiunea punctajului maxim.
- Toate probele comportamentale ale protocolului activ sunt necesare pentru status complete; abandonul este incomplete, nu bot.
- Copacii au aceeași cerință, fără primul afișat în timpul celui de-al doilea. Fără interpretare psihologică.
- Text static ușor distorsionat, mare și contrastant; Submit acceptă o încercare nevidă inclusiv greșită.
- Loading cu cerc și X imediat; timeout 12000ms, o singură finalizare; fără flicker și cu reduced-motion.
- Camera opțională, date locale, fără video salvat; refuzul/datele slabe nu penalizează. Gaze/text/loading au pondere zero.
- Agentul vede numai capturi de ecran și folosește mouse/tastatură. Audit real, fără DOM sau date fabricate.
- Comparați același protocol/input/geometrie. Nu pretindeți accesibilitate universală sau probabilitate validată de umanitate.
- Fără sunet, giroscop, multiplayer, conturi, cookie-uri externe, antrenare model sau agent API propriu în această livrare.
- La ora 12 de dezvoltare se îngheață funcțiile. Ultimele trei ore sunt pentru verificare/prezentare.

## Review Focus

| Risc | Verificare explicită / proprietar |
|---|---|
| Cancel, resize, tab ascuns, frame stall | B1/B2: stroke separat, tentativă invalidă, callback unic, Retry în A1/A2 |
| JSON greșit, complete fals, timp inversat | B0/C0: aceleași fixtureuri negative și invarianta lifecycle |
| Server oprit, upload repetat, rezultat întârziat | A3/C2: export păstrat, idempotency, 409 și sesiuni distincte |
| Date insuficiente, cohortă incompatibilă, leakage | C1/C3: null cu motiv, splituri separate, versiune explicită |
| Agent neconform / camera nu se oprește | B3: audit instrumente; B4: refuz, cleanup și gate; A5: demo fără cameră |

## Primul lot - poate începe acum

| Rol | Începe imediat | Așteaptă numai pentru |
|---|---|---|
| A | A0: scaffold, test/build, reexport, flow | A1 integrează exporturile B0/B1 |
| B | B0: recorder/validare/I/O pe contract | Rularea testelor frontend cere A0; preview în aplicație cere A1 |
| C | C0/C1: modele, features, health/analyze pe fixtureuri | Date reale cer B3 și participanți; API poate fi testat independent |

A nu implementează canvas temporar, B nu creează al doilea proiect Vite, C nu creează interfață proprie. Fixtureurile sunt pentru dezvoltare, etichetate; nu se prezintă drept rezultate reale.

## Ordinea integrării

1. **A0** pe main -> B/C preiau baza fără să recreeze contractele.
2. **B0+B1 + A1** -> V0, protocol draw-v1: un copac, redare, export/import. B încearcă agentul acum.
3. **B2 + A2** -> V1, mvp-v1: copac/punct/copac și comparație vizuală.
4. **C1** poate fi integrat separat; rezultatele numerice rămân indisponibile până atunci.
5. **A3+C2** -> V2, full-v1: text/loading, analiză și salvare; exportul rămâne rezervă.
6. **B3+C3+A4** -> V3: date reale, ponderi, evaluare separată sau explicație clară a lipsei datelor.
7. **B4+A5**, numai la timp și cu nucleu stabil -> extensie gaze. Fără ea aplicația rămâne livrabilă.

## Calendar orientativ de 15 ore

| Interval de dezvoltare | A | B | C | Rezultat |
|---|---|---|---|---|
| 0-0:30 | A0 | B0 independent | C0 | Scaffold și contract comun utilizabil |
| 0:30-2 | A1 | B1, primul test B3 | C1 | V0 real, export |
| 2-5 | A2 | B2/B3 | C1 finalizat | V1 fără cameră |
| 5-7 | A3 | verifică probele/datele | C2 | V2, traseu complet |
| 7-11 | A4 | B3 și participanți | C3/C4 | V3 sau limitare de date declarată |
| 11-12 | A5 integrare | B4 doar dacă gate-ul trece | C4 verificări | Bonus opțional |
| 12-15 | test/demo | test/demo | test/backup | Versiune înghețată, două repetiții |

Checkpointul de la 18:00 este descris separat în DEMO-18. Nu confundați „ora 2 de dezvoltare” cu „ora 18”. Dacă timpul este scurt, livrați V0 real și arătați restul ca plan.

## Reguli de integrare și oprire

- Fiecare are clone propriu și branch codex/ui, codex/capture sau codex/backend. Nu schimbați branchurile altui rol în același folder.
- Commituri mici, numai fișiere proprii, handoff cu verificări. A integrează pe rând și rulează un traseu scurt; C confirmă pytest.
- Blocaj >15 minute: spuneți intrarea exactă lipsă și continuați partea independentă. Nu dublați codul altui rol.
- API instabil -> demo local JSON; agent necapabil -> limitare de instrument; date puține -> fără calibrare validată; cameră întârziată -> dezactivată.
- Nu modificați contractul unilateral. A coordonează o schimbare comună a tipurilor, schemelor, fixtureurilor și consumatorilor.

## Criteriul final de livrare

- [ ] Traseu real complet sau versiunea redusă declarată explicit; nimic simulat prezentat drept real.
- [ ] Test/build frontend și pytest backend trec pentru codul livrat; import/export și sesiune de rezervă verificate.
- [ ] Datasetul, configurațiile și limitele pot fi explicate; nicio persoană umană în splituri diferite.
- [ ] Stop/Retry, JSON invalid, server oprit, X/timeout și camera refuzată nu produc verdict de bot.
- [ ] README are comenzile reale de pornire; două repetiții; fiecare explică propriul modul în 30 secunde.
