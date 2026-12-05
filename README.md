# CROCO

**Challenge-Response Observation for Classifying Operators**

*Human or AI?*

**AI evolves. Verification adapts.**

Prototip experimental pentru Hackathon 2080. Comparăm interacțiunile unor oameni și ale unui agent care vede doar ecranul; explorăm cum se schimbă utilitatea probelor când agentul învață strategia.

**Stare actuală: taskuri explicite, prompturi și contracte comune cu fixtureuri verificabile. Aplicația nu este încă implementată.** Interfața produsului va fi integral în engleză; ghidurile echipei sunt în română, prompturile și contractele tehnice în engleză.

## Începe aici

1. Citește [contextul și deciziile](docs/CONTEXT.md) și [obiectivul pentru ora 18:00](docs/DEMO-18.md).
2. Alegeți o singură persoană pentru fiecare rol. Fiecare deschide propriul clone în asistent și copiază **Promptul de pornire** din START-ul său. AI-ul scrie codul; voi verificați livrările.
3. Citiți [regulile pentru AI](AGENTS.md) și [modul de lucru Git](CONTRIBUTING.md).
4. [Contractul comun](contracts/README.md) există deja. A începe A0 (baza frontend); B începe B0 (recorder/validare), C începe C0/C1 (modele/analiză). B așteaptă A0 numai pentru rularea testelor frontend. Nu creați trei aplicații.

**Ce urmăriți:** fiecare lucrează din propriul START, în ordinea taskurilor și cu checkboxurile de acolo. Înainte de primul task citește și AGENTS.md, [criteriile de jurizare](docs/CRITERII-DE-JURIZARE.md), [regulile de stil](docs/STIL.md) și contractul comun. Planul lung este pentru ordinea integrării, nu un al doilea set de taskuri de executat separat.

| Rol | Responsabilitate | Instrucțiuni | Branch |
|---|---|---|---|
| A - de atribuit | Interfață, rezultate vizuale, integrare | [START A](docs/echipa/START-A-interfata.md) | `codex/ui` |
| B - de atribuit | Canvas, evenimente, punct, agent | [START B](docs/echipa/START-B-capturare-agent.md) | `codex/capture` |
| C - de atribuit | Backend, indicatori, date, ponderi | [START C](docs/echipa/START-C-backend-analiza.md) | `codex/backend` |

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

Traseul complet urmărit: camera opțională -> copac 1 -> punct -> copac 2 -> text static distorsionat -> loading cu cerc și X -> rezultate. Prima versiune se construiește fără cameră și fără scor. Comenzile de instalare/pornire vor fi adăugate de A și C odată cu codul executabil.

Rezultatele sunt experimentale: răbdarea, desenul sau privirea nu dovedesc singure că participantul este om. Nu prezentăm un scor drept probabilitate validată și nu pretindem accesibilitate universală.

## Prima verificare disponibilă acum

Din rădăcina repository-ului, într-un mediu Python:

```bash
python -m pip install -r contracts/requirements-dev.txt
python contracts/check_contracts.py
```

Verifică schemele și exemplele publicate; nu reprezintă un test al aplicației încă neimplementate. Instrucțiunile START precizează comenzile pe care fiecare rol trebuie să le adauge și să le ruleze odată cu implementarea.
