# Predare către Gabi: analiza unificată v3

Ioana a aprobat varianta cu cei 11 candidați ai Gabrielei și ponderare per
indicator, păstrând verificările utile din v2. Codul matematic este acum unic:
app.behavioral_features + app.behavioral. Lab, behavioral.py și extended.py îl
apelează direct. extended.py este doar punct de intrare compatibil ca nume.

## Ce trebuie să faci

1. Salvează schimbările tale și preia main. Păstrează SQLite și planurile private.
   Nu modifica participanții sau spliturile pentru a obține un rezultat diferit.
2. Din api/, rulează pe baza etichetată existentă:

```powershell
.venv/Scripts/python.exe scripts/extended.py --database data/croco.sqlite3 --pool-surfaces --out ../demo/private/reports/unified-v3
```

Nu ai nevoie de token sau server pentru această comandă. SQLite se deschide
read-only. Fiecare rulare scrie un JSON nou, fără să suprascrie final-* sau extended-*.
behavioral.py acceptă exact aceleași argumente și produce același conținut.

Alternativ, cu planurile originale CSV:

```powershell
.venv/Scripts/python.exe scripts/extended.py --humans ../demo/private/participants-plan.csv --human-folder ../demo/private/exports/humans --agents ../demo/private/agent-plan-v3-all.csv --agent-folder ../demo/private/exports/agent --pool-surfaces --out ../demo/private/reports/unified-v3
```

Argumentele --humans și --pool-surfaces sunt acum explicite. Dacă baza conține
și alte protocoale/inputuri etichetate, folosește planul CSV al cohortei, fără
relabeling. Raportează numărul real de sesiuni, nu presupune automat că sunt 38.

3. Trimite Ioanei JSON-ul nou privat. Se deschide în Lab > Expanded index > Open
   expanded report. Pentru calcul direct în Lab, repornește backendul după pull.
4. Refă graficele din raportul v3, fără să amesteci scorurile cu v2/extended vechi.
   Păstrează rezultatul vechi cu eticheta sa. Nu selecta formula după separarea
   oamenilor de agenți în evaluation; această reanaliză rămâne exploratorie.

## Modificări față de extended.py din 72f2bcb

- Aceiași 11 candidați. w_j=max(0,D_j-F_j)/11, fără ponderi pe familii.
- Spearman pe reference + human weighting, o mediană per persoană, minimum șase
  persoane, prag absolut 0.90 și ordine fixată în contract. Candidatul redundant
  se exclude explicit; ponderea lui nu se redistribuie.
- F acordă fiecărei persoane aceeași influență. Minimele de date se verifică
  separat pentru fiecare indicator, atât la referință, cât și la ponderare.
- Lipsa referinței dezactivează indicatorul cu motiv; nu mai produce TypeError.
  Lipsa datelor necesare ponderării dezactivează explicit acel indicator în
  configurație, cu pondere atribuită zero și motiv. Ratele neobservate rămân
  null; nu pretindem că am estimat separare zero. Bugetul nu se redistribuie.
- Datele lipsă într-un indicator activ produc index null și limite posibile,
  nu un scor artificial mai mic. Intervalul nu este interval de încredere.
- Duplicate, suprapunere de persoane între splituri, amestec de protocoale/inputuri,
  lipsa auditului agentului și datele sintetice sunt respinse.
- Forma folosește poliliniile afișate, ca în v2, inclusiv segmentele desenate peste
  goluri temporale. Nu inventează mișcarea fizică; viteza păstrează filtrul de 200 ms.
- jumpReacquireMs cere o revenire observată după fiecare salt, cu țintă recentă
  și contact valid pentru touch/pen. Revenirea neobservată nu devine 5000 ms;
  valoarea rămâne lipsă, cu motiv. Rezultatele disponibile descriu doar revenirile
  observate, deci nu eliminați sesiunile lipsă din explicația graficului.
- textKeyIntervalMs folosește inserări consecutive de un singur caracter.
  Paste/delete/editări necunoscute întrerup secvența. Nu sunt timpi fizici de taste.
- Loading/gaze rămân fără ponderi. Textul este autorizat numai în raportul
  experimental v3; nu schimbăm clasificarea publică sau probele.

## Câmpurile pentru grafice

- analysisVersion trebuie să fie behavioral-index-v3.
- records: sessionId, group, label, split, surface, exclusionReason și features.
  Fiecare features[nume] are value și reason; null nu se înlocuiește cu zero.
- factors[nume]: interval de referință, retained, reason, redundantWith.
- phases.baseline[nume] / phases.adapted[nume]: weight, humanMean, normalMean,
  informedMean, numărătorile și excludedIds. Sunt rate de flag per factor.
- evaluation: sessionId și results.baseline/results.adapted. Fă legătura cu
  records prin sessionId; rezultatul are index, lowerBound, upperBound, coverage,
  flags și contributions[nume]. Nu citi vechiul configs[phase].evaluation.
- correlations: auditul redundanței. Nu utiliza evaluation pentru selecție.

Contract complet: [behavioral-index-v3.md](../../contracts/behavioral-index-v3.md).
Rapoartele v2 au schemă istorică păstrată; Lab cere recalculare v3, nu le
convertește tacit. Graficele locale ale Gabrielei nu au fost disponibile aici.

## Verificări

Suita completă backend: 250 teste trecute, inclusiv identitatea rapoartelor
API/ambelor CLI și păstrarea bazei. Suita frontend: 198 teste trecute.
TypeScript, build Vite și contracte verificate.
Chrome: import v3, baseline/adapted, export JSON identic, desktop și mobil,
capturi inspectate. Datele de QA sunt sintetice și nu intră în studiu.

Calculul cu toate cele 38 de sesiuni și spliturile originale se face la Gabi.
Nu s-au inventat etichete și nu s-a modificat baza privată. /api/analyze și
calibrarea veche rămân separate. Nu s-a făcut deploy Netlify.

Criterii susținute: calitatea prototipului prin un singur calcul verificat,
relevanța prin mai multe observații comportamentale, prezentarea prin factori
explicabili și lipsuri vizibile. Nicio promisiune de detector validat.

## Disponibilitate în exporturile locale, fără etichete inventate

16 exporturi umane: forma, unghiurile, entropia, vitezele, întârzierea inițială,
tracking și revenirea observată sunt disponibile în toate. Pauzele în 14,
straightness în 12, inserările de text în 15.
10 exporturi agent: pauzele în 1, revenirea după toate salturile în 0,
trackingError în 9; ceilalți indicatori în 10. Lipsa pauzelor între trasări
poate însemna o singură trasare. Nu o transformați în semn de bot.
Acestea sunt verificări de disponibilitate, nu scoruri pe setul complet.
