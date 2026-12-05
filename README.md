# CROCO

**Challenge–Response Observation for Classifying Operators**

*Human or AI?*

**AI evolves. Verification adapts.**

Prototip experimental pentru Hackathon 2080. Comparăm interacțiunile unor oameni și ale unui agent care vede doar ecranul; explorăm cum se schimbă utilitatea probelor când agentul învață strategia.

**Stare actuală: documentație de pornire. Aplicația nu este încă implementată.** Interfața produsului va fi integral în engleză; documentația echipei este în română.

## Începe aici

1. Citește [contextul și deciziile](docs/CONTEXT.md) și [obiectivul pentru ora 18:00](docs/DEMO-18.md).
2. Alegeți o singură persoană pentru fiecare rol. Fiecare îi dă propriului asistent fișierul START corespunzător.
3. Citiți [regulile pentru AI](AGENTS.md) și [modul de lucru Git](CONTRIBUTING.md).
4. A publică baza frontend și contractul comun; B și C construiesc modulele separate. Nu creați trei aplicații.

| Rol | Responsabilitate | Instrucțiuni | Branch |
|---|---|---|---|
| A — de atribuit | Interfață, rezultate vizuale, integrare | [START A](docs/echipa/START-A-interfata.md) | `codex/ui` |
| B — de atribuit | Canvas, evenimente, punct, agent | [START B](docs/echipa/START-B-capturare-agent.md) | `codex/capture` |
| C — de atribuit | Backend, indicatori, date, ponderi | [START C](docs/echipa/START-C-backend-analiza.md) | `codex/backend` |

## Documentele de referință

- [Specificația curentă](docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md)
- [Planul de implementare pe 15 ore, inclusiv contractele comune](docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md)
- [Taskboard pentru primul demo](docs/DEMO-18.md)

Traseul complet urmărit: camera opțională → copac 1 → punct → copac 2 → text static distorsionat → loading cu cerc și X → rezultate. Prima versiune se construiește fără cameră și fără scor. Comenzile de instalare/pornire vor fi adăugate de A și C odată cu codul executabil.

Rezultatele sunt experimentale: răbdarea, desenul sau privirea nu dovedesc singure că participantul este om. Nu prezentăm un scor drept probabilitate validată și nu pretindem accesibilitate universală.
