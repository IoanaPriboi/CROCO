# Predare: index comportamental v2

Rol: A, integrare și extindere Python autorizată explicit de Ioana.
Branch de lucru: `frontend`. Versiune: `behavioral-index-v2`.

## Ce s-a schimbat

Index separat, cu patru familii și maximum 0.25 contribuție per familie:

- Ritm: variația relativă a vitezei și proporția pauzelor dintre trasări.
- Construcție: numărul trasărilor și unghiul tipic al schimbărilor de direcție.
- Repetare: diferența de formă și diferența suplimentară de traseu ordonat.
- Urmărire: distanța mediană cursor-țintă.

Ambele desene contribuie la măsurătorile ritmului și construcției. Dispersia,
abaterea standard și CV nu sunt ponderate ca trei dovezi independente. Corelațiile
Spearman folosesc o mediană per persoană, numai în reference și human weighting.
Factorii foarte corelați sunt reprezentați de unul singur, după o ordine fixată
în contract. Limita 0.90 și minimum șase persoane sunt alegeri de pilot, nu o
dovadă de independență statistică. Fiecare persoană are influență egală la F,
chiar dacă are mai multe sesiuni.

Matematica exactă și selecția sunt în [contract](../../contracts/behavioral-index-v2.md).
Sunt folosite metode standard de dispersie și corelație, dar combinația CROCO
este experimentală. Nu există prag de verdict sau probabilitate de umanitate.

Forma v2 compară poliliniile desenate efectiv de Canvas/replay. Pauzele dintre
evenimente nu șterg segmentele pe care aplicația le-a afișat. Nu reconstituim
mișcarea fizică din golurile de observație; viteza păstrează regula de 200 ms.
Anularea unei trasări, lipsa închiderii sau suprafețele incompatibile rămân motive
explicite de indisponibilitate. Endpointul descriptiv v1 rămâne neschimbat.

## Gabi: comanda recomandată

1. Salvează lucrul propriu, preia `main` în copia ta și păstrează baza existentă.
   Baza și rapoartele private nu sunt în Git. Nu muta persoane între splituri.
2. Din `api/`, fără token sau server pornit:

```powershell
.venv/Scripts/python.exe scripts/behavioral.py --database data/croco.sqlite3 --pool-surfaces --out ../demo/private/reports/behavioral-v2
```

Comanda deschide SQLite în mod read-only, ia numai sesiunile deja etichetate și
păstrează etichetele, auditurile și spliturile. `--pool-surfaces` este explicit
pentru cele trei dimensiuni din pilot. Nicio configurație veche nu este activată
sau suprascrisă. Fiecare rulare scrie un fișier nou, cu dată și identificator.
Dacă există alte protocoale sau moduri de input în baza etichetată, scriptul
oprește amestecarea lor; folosește planul CSV al cohortei corecte, fără relabeling.

Alternativ, exact planurile CSV deja folosite la analiza veche:

```powershell
.venv/Scripts/python.exe scripts/behavioral.py --humans ../demo/private/participants-plan.csv --human-folder ../demo/private/exports/humans --agents ../demo/private/agent-plan-v3-all.csv --agent-folder ../demo/private/exports/agent --pool-surfaces --out ../demo/private/reports/behavioral-v2
```

Pentru variante prestabilite cu modele diferite folosește planul aferent și un
director de ieșire separat, fără selectarea variantei după rezultat. Nu modifica
rapoartele `final-*`. Trimite Ioanei noul JSON în mod privat, nu prin Git.

## În interfață

Repornește backendul după preluarea codului. În `Lab > Sessions`, selectează
sesiunile etichetate din cele trei splituri. În `Expanded index`, bifează explicit
pooling dacă dimensiunile diferă și apasă `Calculate expanded index`.

Sau folosește `Open expanded report` pentru JSON-ul calculat de script. Este
afișat ca raport importat cu proveniență neverificată. `Configuration` comută
baseline/adapted pe aceeași selecție. `Explain this result` arată factorii,
intervalele de referință, marcajele și contribuția numerică a fiecărei familii.
`Export expanded report` păstrează raportul, inclusiv regulile, ponderile,
corelațiile, numărătorile și motivele valorilor lipsă.

Rezultatele normale `/api/analyze`, calibrarea v1 și rapoartele înghețate rămân
separate. Noul index este în Lab; nu pretindem că pagina publică Netlify a primit
o calibrare activă. Nu s-au schimbat probele sau formatul exporturilor brute.

## Date verificate local

- 16 exporturi umane existente: șapte factori disponibili în toate cele 16.
- 10 exporturi existente de agent de pe `origin/data/nonhuman`: forma, traseul,
  pauzele și construcția disponibile în toate; trackingError disponibil în nouă.
- Nu am atribuit splituri după numele fișierelor. Baza locală nu are metadatele
  Gabrielei; ponderile și indicii pentru toate cele 38 de sesiuni NU au fost
  calculate aici. Gabi le calculează cu comanda de mai sus pe planul real.
- Rapoartele locale de disponibilitate sunt în `demo/private/reports/`, ignorat
  de Git. Aceste verificări nu sunt o evaluare nouă a performanței detectorului.

## Interpretare și limitări

Pentru un factor lipsă nu punem zero și nu redistribuim ponderea. Dacă există
pondere activă nemăsurată, indexul este null și afișăm un interval de valori
posibile. Acesta nu este interval de încredere statistic. Dacă nu sunt date
suficiente pentru ponderea unei familii, nici intervalul total nu este calculat.

Noua analiză este exploratorie deoarece evaluarea a fost deja inspectată în
versiunea veche. Nu modificați selecția factorilor sau pragul de corelație după
citirea rezultatelor. Pentru validare independentă vor fi necesare sesiuni noi.
Ecranele și participanții sunt confundate în acest pilot, iar latența și
interpolarea controllerului influențează agentul. Lipsa unui indicator nu este
semn că participantul este bot. Probele rămân limitate ca accesibilitate.

## Verificări și criterii

- 245 teste backend trecute; avertismentul existent Starlette/httpx rămâne.
- 197 teste frontend trecute; TypeScript și build Vite trecute.
- Chrome real, QA sintetic: import de raport, comutare baseline/adapted, export
  JSON identic, capturi desktop 1440 px și mobil 390 px inspectate. Fără erori
  JavaScript sau overflow al paginii; tabelele se derulează orizontal.
- Contracte: patru scheme, 11 enumuri, 11 fixtureuri valide și șapte respingeri.
- Teste matematice pentru inversarea sensului desenării, forma afișată peste un
  gol temporal, pauze nenule, bugete de familie, redundanță, ponderare per persoană,
  lipsa datelor, identitatea spliturilor și absența influenței evaluation asupra fitului.
- Fișiere principale: `api/app/behavioral*.py`, `api/scripts/behavioral.py`,
  testele aferente, contractul v2 și `web/src/screens/BehavioralLab.tsx`.
- Endpoint nou: `POST /api/lab/behavioral-report`, autentificare operator,
  fără efecte asupra SQLite sau configurațiilor vechi. Fără dependențe noi.
- Criterii susținute: calitatea prototipului prin verificări reproductibile;
  relevanță și originalitate prin utilizarea mai multor comportamente;
  prezentare prin contribuții explicabile. Impactul rămâne de laborator pilot,
  nu de produs care poate bloca automat oameni.
