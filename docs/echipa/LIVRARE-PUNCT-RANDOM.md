# Predare: punct randomizat, full-v3

Stare: publicat pe main și frontend în commitul e560e2c, cu autorizarea Ioanei
din 6 decembrie 2026. Modul collection pregătit anterior este inclus în livrare.
Site public: https://croco-aingels.netlify.app/.
Deploy Netlify verificat: 6b1498b329272bfae1fe67d1, construit din e560e2c.
Publicarea Git și deploy-ul Netlify rămân pași separați la actualizările viitoare.
Micșorarea ulterioară a textului este în grija Gabrielei și nu face parte din
această livrare. Textul păstrează markerul static-distorted-v3-20px.

## Comportament și contract

- full-v3 este protocolul implicit. Aceleași cinci probe și aceleași instrucțiuni.
- Punctul are traseu variabil pe sesiune și reîncercare, două salturi la momente
  variabile și limite fixe de viteză/distanță. Durata rămâne 20 secunde.
- Generatorul reproduce traseul din challengeSeed și attempt. Aceste informații
  nu se dau participantului screen-only. Nu este o garanție de securitate.
- Full-v2 rămâne importabil. Nu schimbați protocolId în exporturile existente și
  nu combinați versiunile la calibrare, ponderare sau evaluare.
- Formulele Python, ponderile și criteriul de compatibilitate a suprafețelor
  rămân cele existente. Un traseu randomizat nu dovedește că participantul e om.

Specificația exactă: [contracts/random-tracking.md](../../contracts/random-tracking.md).

## Fișiere și interfețe pentru echipă

Ioana a cerut implementarea acestei schimbări aici. Sunt incluse modificările
strict necesare în modulele B/C, fără implementări paralele ale modulelor.

- A: App, Start, SessionFlow, Tracking, session, flow și validarea configurațiilor
  Lab acceptă full-v3. Contractele comune declară noul protocol și markerul probei.
- B: randomTarget.ts exportă createRandomTarget(seed, attempt), care produce
  jumpTimesMs, phaseAt(t) și targetAt(t). tracking.ts și TrackingTrial primesc
  opțional targetMode ('legacy-v1' implicit, 'random-v1' pentru full-v3).
  Validatorul de import recunoaște full-v3. Recorderul și desenul nu sunt modificate.
- C: api/app/models.py adaugă full-v3 la tipul și secvența protocoalelor.
  api/tests/test_random_tracking.py verifică markerii, analiza și separarea cohortelor.
  Nu se schimbă dependențe Python, formule, stocare sau autentificare.
- Documente: README, CONTEXT, agent-protocol, contractele pentru tracking/ghid,
  COLECTARE-ONLINE și planul 2026-12-06-random-tracking.

trialStart pentru tracking full-v3 conține trackingPresentation=random-waypoints-v1,
durationMs=20000 și targetDiameterPx=20. targetJump păstrează timpul efectiv al
cadrului afișat și adaugă plannedElapsedMs. Markerul random nu este acceptat sub
un protocol vechi. Ghidul desenului este obligatoriu în full-v2 și full-v3.

## Verificări efectuate

- RED: cele două teste noi de variație au demonstrat că vechiul generator folosea
  numai paritatea seed-ului și repeta traseul la retry. Au trecut după implementare.
- RED: full-v3 era respins de flow și backend; un marker random pe full-v2 era
  acceptat. Testele au trecut după actualizarea contractului.
- Frontend: 189 teste, 30 fișiere, toate trecute.
- Backend: 196 teste trecute, cu bază SQLite temporară separată pentru fiecare test.
  Rămâne avertismentul existent Starlette/httpx de depreciere, fără test eșuat.
- TypeScript, build normal și build collection: trecute.
- Contracte: 3 scheme, 9 enumuri, 3 mapări, 10 fixtureuri valide și 7 respinse.
- Generator: seed zero/maxim, seed-uri de aceeași paritate, retry, reproducere fără
  dependență de frame rate, margini, viteză și distanțe ale salturilor.
- Controller: salturi înregistrate pe primul cadru efectiv după momentul planificat,
  fără coordonate viitoare, invalidare la blocarea randării; testele legacy trec.
- Chrome pe build collection static: toate cele cinci probe, export full-v3,
  reimport identic, zero cereri API și zero erori JavaScript. Captură vizuală verificată.
- Aceleași verificări au trecut pe domeniul public Netlify, într-un browser fără
  autentificare. Salturile în exportul QA au momentele planificate 6829 și 13006 ms;
  momentele efectiv afișate sunt aproximativ 6840,3 și 13007,3 ms.
- Exportul QA full-v3 a fost analizat prin backendul local repornit; toate cele
  trei valori sunt disponibile. Exportul QA full-v2 este încă acceptat.
- Niciun export QA nu a fost salvat în baza participanților. Fișierele QA sunt
  ignorate în .work/. Aceste rulări folosesc DOM și nu sunt date valide de agent.
- Backendul local a fost repornit cu backup și păstrarea celor 6 sesiuni existente.
  Tokenul Lab a fost regenerat, copiat numai în clipboard și nu a fost salvat în Git.

## Review și publicare

1. Verificați la http://127.0.0.1:5173, într-o sesiune nouă. Nu reîncărcați o
   sesiune nesalvată. Exportul nou trebuie să aibă protocolId full-v3.
2. După publicarea commitului comun, Ana/Gabi preiau toate modificările,
   inclusiv contracts/, și repornesc frontendul/backendul. Schema este memorată
   în procesul Python; simplul pull nu este suficient pentru un server deja pornit.
3. Pentru Netlify se încarcă numai web/dist-collection/, reconstruit cu
   npm run build:collection. Nu încărcați .work/, baza de date sau exporturi personale.
4. Verificați linkul public fără autentificare, apoi o sesiune completă cu export.
   Codul local și push-ul GitHub nu actualizează automat deploy-ul manual Netlify.

Ana și Gabi: salvați propriile modificări prin commit, apoi rulați git fetch origin
și git merge origin/main pe branchul propriu. Reporniți backendul înainte să
importați full-v3 în Lab. Nu este necesară o bază nouă de date.

Limită de colectare rămasă: calibrarea cere dimensiuni efective identice ale
suprafețelor. Calculatoare diferite pot produce cohorte diferite. Această schimbare
nu relaxează regula și nu validează empiric dificultatea egală a tuturor traseelor.

## Dovezi pentru jurizare

Calitate și UX: traseu complet, export/import și compatibilitate verificate.
Relevanță și originalitate: reducerea memorării unui traseu fix, cu observații reale.
Impact: versiuni și importuri păstrate pentru colectare reproductibilă.
Prezentare: explicație verificabilă a generatorului și a limitelor, fără promisiune
de clasificare sigură sau punctaj garantat.
