# Prag exploratoriu pentru rezultatul demonstrativ

Rol A, integrare autorizată de Ioana. Actualizare din 6 decembrie 2026.
Înlocuiește regula vizuală anterioară care afișa roșu pentru orice scor pozitiv.
Probele, indicatorii, ponderile, API-ul și configurația v3 nu sunt schimbate.
Mesajele principale sunt Human-like behavior, Automation-like behavior și
Inconclusive result, cu Experimental classification vizibil. Explicațiile,
acoperirea și intervalele se deschid prin About this score. Aceste etichete
descriu comparația experimentală, nu o identitate verificată.

## Metodă fixată înainte de verificarea evaluării

Din raportul înghețat behavioral-v3-8437aea9bf9f233f, numai weighting:

- 5 persoane, 10 sesiuni umane; 2 rulări agentNormal și 2 agentInformed.
- H = maximul limitelor superioare umane: 0.2863636363636364.
- A = minimul limitelor inferioare ale agenților: 0.4318181818181818.
- Pentru H < A, pragul T = (H + A) / 2 = 0.3590909090909091.
- Pentru interval [L, U]: verde dacă U <= T, roșu dacă L > T; altfel neutru.
- Un scor complet s este intervalul [s, s]. Comparația folosește precizia integrală.

Folosim limite conservative pentru măsurătorile lipsă, fără imputare cu zero
și fără renormalizarea scorului după indicatorii disponibili. Maximul pe sesiuni
este și maximul maximelor per persoană, nu o medie influențată de numărul de sesiuni.
Mijlocul intervalului liber maximizează distanța minimă până la cele două limite
observate. Nu este un prag optim pentru populație sau un prag validat de securitate.

Scriptul refuză exportul dacă intervalele se suprapun, lipsesc suficiente persoane/
rulări în weighting sau există observații weighting excluse/neevaluabile.
Interfața aplică pragul exclusiv pentru configVersion și phase potrivite.
Fără indicatori activi disponibili sau la incompatibilitate nu inventează rezultat.

## Reproducere și integrare

```powershell
api/.venv/Scripts/python.exe api/scripts/export_demo_threshold.py api/data/behavioral-v3.json web/src/results/demo-threshold.json
```

Raportul sursă rămâne privat. JSON-ul exportat conține doar parametri și numărători
agregate, fără sesiuni, identificatori de participanți sau date individuale.
Pragul se calculează în Python o singură dată. Interfața compară scorul/limitele
primite de la backend cu valoarea înghețată; nu recalculează indicatorii.
Nu se schimbă contractul răspunsului și nu este necesară reconfigurarea Render.

Fișiere: api/scripts/export_demo_threshold.py, api/tests/test_demo_threshold.py,
web/src/results/demo-threshold.json, FixedIndexPanel.tsx și testele aferente,
web/src/screens/PublicDemo.test.tsx, documentația de predare.

## Ce putem susține

După fixarea artefactului, evaluarea descriptivă pe raportul local a arătat:
8 sesiuni umane sub prag; 3 agentNormal și 3 agentInformed peste prag.
Aceste rezultate nu au schimbat formula sau pragul. Nu revendicăm acuratețe
generală, independență deplină a studiului sau absența rezultatelor fals pozitive.
Raportul era deja exploratoriu, iar datele fuseseră inspectate anterior.

Weighting a fost folosit și pentru calcularea ponderilor, deci separarea observată
acolo nu este validare independentă. Eșantionul este mic, sesiunile sunt repetate,
ecranele sunt amestecate, iar agenții au limitările modelului și harness-ului.
Un rezultat verde este compatibil cu profilul demonstrativ, nu dovadă de umanitate.
Un rezultat roșu nu dovedește AI. Pentru un produs real trebuie date independente,
evaluarea accesibilității și o țintă explicită de erori, stabilită înainte de test.

Criterii susținute: calitatea prototipului (calcul reproductibil și verificări),
relevanță/UX (rezultat parțial interpretabil), prezentare (prag și limite explicate).
Nu extindem afirmațiile de impact/originalitate din proiect.

Verificări: 259 teste backend și 212 frontend trecute; TypeScript și build public
trecute. Testele acoperă pragul exact, intervalele sub/peste/intersectând pragul,
lipsa datelor și configurațiile incompatibile. Chrome: cinci stări cu fixture
sintetic și răspunsuri simulate, inclusiv intervalul 0.036-0.186, fără erori JS;
layout desktop/mobil și capturile inspectate. Artefactul agregat este reprodus
identic din raportul privat. Nicio sesiune personală nu a fost transmisă pentru QA.
