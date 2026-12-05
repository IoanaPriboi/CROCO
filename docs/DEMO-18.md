# Primul demo - 5 decembrie 2026, ora 18:00 (România)

Acesta este un checkpoint pentru mentori, nu promisiunea întregii aplicații în două ore. Orele de mai jos sunt ținte; dacă întârziem, reducem funcțiile, nu verificarea. Planul complet rămâne pentru cele 15 ore.

## Ce demonstrăm obligatoriu

- [ ] CROCO pornește pe laptopul demo, cu interfață în engleză.
- [ ] Un utilizator desenează un copac liber.
- [ ] Sunt înregistrate punctele și timpii reali.
- [ ] Rezultatul este redat din date, nu dintr-o imagine pregătită.
- [ ] Exportul JSON și reimportul păstrează desenul.
- [ ] Explicăm adaptarea și ce nu am validat încă.

Bonus numai după acestea: două desene suprapuse, proba cu punctul, o sesiune reală de agent. Camera, scorul adaptiv și publicarea online nu blochează acest checkpoint.

Verificați [criteriile de jurizare](CRITERII-DE-JURIZARE.md) și [stilul textelor](STIL.md). La checkpoint arătăm prototipul și UX prin ce funcționează, explicăm originalitatea/adaptarea și impactul, apoi precizăm limitele. Nu prezentăm funcțiile planificate ca implementate doar pentru a acoperi criteriile.

## Sarcini fără suprapunere

| Țintă | A - interfață / integrare | B - capturare / agent | C - backend / analiză |
|---|---|---|---|
| Primele 15 minute de implementare | A0: scaffold unic și reexportul tipurilor publicate, commit comun | B0: recorder/validare pe contractul existent | C0: modele Python și teste pe fixtureurile existente |
| 16:45 | Start -> probă -> rezultat, conectează canvasul B | Canvas + recorder + export/import, livrează imediat | Health/analyze; indicatori disponibili sau null cu motiv |
| 17:15 | Redare/overlay dacă există date, funcționează fără server | Punct + a doua probă prin componenta reutilizabilă; verifică anulări | Verifică fixtureurile și sesiunea reală; documentează pornirea |
| 17:35 | Integrare, probează traseul pe laptopul demo | O încercare de agent dacă instrumentul permite desenul | Integrare API numai dacă nu pune demo-ul în pericol |
| 17:45 | Înghețare, export de rezervă, repetiție | Verifică export/reimport și proveniența datelor | Pregătește explicația formulei și limitările |
| 18:00 | Demo funcțional | Explică capturarea și agentul | Explică adaptarea planificată / implementată |

Contractul comun există în `contracts/`; nu se mai negociază trei formate separate. A publică baza frontend A0; B pregătește B0, C modelele/analiza C0/C1 în paralel. B primește test runnerul prin A0. Dacă orele țintă au trecut, începeți cu această primă livrare și păstrați înghețarea la 17:45, reducând funcțiile. A nu implementează componentele B ca soluție temporară și nu dublează analiza C.

## Handoff obligatoriu

La fiecare livrare trimiteți: commit/PR, fișierele schimbate, ce exportă modulul, comanda și rezultatul verificării, ce lipsește. A integrează câte un modul și verifică din nou traseul. Nu lăsați integrarea pentru 17:55.

## Prezentare de 90 de secunde

1. Problema: AI rezolvă răspunsuri; explorăm comportamentul în timpul rezolvării.
2. Demonstrație live: desen și datele reale rezultate.
3. Comparație cu agentul, numai dacă avem o rulare reală; altfel explicăm protocolul pregătit.
4. Diferențiator: ponderi care scad când un indicator nu mai separă bine oamenii de agenți.
5. Limitări: eșantion mic, teste vizuale/motorii, fără verdict universal. Cereți mentorilor feedback despre ipoteză și accesibilitate.
