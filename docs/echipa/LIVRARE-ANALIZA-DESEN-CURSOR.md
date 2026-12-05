# Analiza desenului și capturarea cursorului

Status: livrare peste 779c0c0 pe codex/ui, destinată integrării pe main. Ioana a autorizat modificările Python, captura cursorului, textul mai mic și publicarea după auditul datelor. A renunțat explicit la verificarea manuală a zoomului; aceasta nu este raportată ca trecută. Pașii actuali de preluare și colectare sunt mai jos.

## Ce poate verifica Ioana

1. Deschide aplicația la http://127.0.0.1:5173/ și execută o sesiune nouă. Mută cursorul și fără să desenezi. Probele și gesturile cerute sunt aceleași.
2. În Results, alege Analyze drawing process. Compararea include forma, traseul ordonat și distanța dintre punctele de început/final. Secțiunile expandabile arată timpi, pauze, geometrie, dispersie și ordinea trasărilor.
3. În Session details and events, alege Event stream: Cursor samples. Vezi poziția normalizată în pagina aplicației, timestampul, starea butoanelor și observed/held/unknown. Poți filtra separat fiecare probă. Tabelele late se pot derula orizontal pe telefon.
4. Export session și Save to server păstrează noul canal. Analiza singură nu salvează sesiunea. Pentru o verificare completă, importă exportul și compară din nou rezultatele.
5. Backendul local a fost repornit cu versiunea nouă și aceeași bază SQLite, cu backup local ignorat de Git. Cele patru sesiuni existente au fost comparate cu backupul și sunt intacte. Fiecare server folosește propriul token operator, conform README; tokenurile și bazele locale nu sunt livrate prin Git.

## Contractul pentru Ana și Gabi

- `contracts/types.ts`, `session-v1.schema.json` și `cursor-capture.md`: noul eveniment cursorSample, markerul viewport-sampled-v1, interval nominal 50 ms, coordonate viewport și observedAtMs. Nu folosi aceste coordonate ca puncte de canvas. Timpul real tMs este autoritar.
- `web/src/screens/cursorCapture.ts` și `useCursorRecorder.ts`: captură pasivă pe toate probele active. Pozițiile held nu sunt observații noi. Ieșirea din pagină, blur, tab ascuns, resize, anularea pointerului și ridicarea degetului produc poziție necunoscută. Doar pointerul primar este urmărit. Nu se inventează poziții în afara paginii și nu se schimbă inputMode din simplul hover.
- În fișierul Anei `web/src/capture/validation.ts` sunt doar trei linii pentru invariantul temporal comun: observedAtMs nu poate fi după tMs. Probe/recorder/drawing controller nu au fost rescrise. Același control este în validatorul Python și în verificarea contractelor.
- `POST /api/drawing-analysis` acceptă Session și răspunde cu DrawingAnalysis, analysisVersion=drawing-details-v1, descriptiveOnly=true. Nu folosește etichetele, nu salvează și nu modifică ponderile. Formula fiecărui indicator este în `contracts/drawing-analysis.md`.
- Python calculează 25 de măsurători per desen și 8 comparații: început/final, număr și durată de trasări, pauze, lungime, rectiliniaritate, direcții, medie/mediană/varianță/SD/CV/MAD/IQR, distanță de formă și de traseu ordonat. UI afișează valorile primite. Nu există un al doilea calculator numeric în TypeScript.
- Eticheta veche Change between drawings a devenit Change in median drawing speed. Cei trei FeatureId și calculele ponderilor sunt aceiași. Noile statistici sunt descriptive; includerea lor în clasificare cere validare și versiune nouă de calibrare.
- Publicați frontendul, contractele și backendul împreună. Un backend vechi respinge cursorSample; reporniți-l după actualizare. Sesiunile vechi validează în continuare și pot fi analizate pentru trasări, dar hover-ul absent nu poate fi recuperat.

## Verificări efective

- Frontend final: 164 teste în 28 de fișiere, toate trecute; typecheck și build Vite trecute.
- Backend: 178 teste trecute, cu baze temporare. Rămâne un avertisment de deprecere Starlette/httpx din dependențele existente; nicio eroare de test.
- Contracte: 3 scheme, 9 enumuri comune, 3 mapări de câmpuri, 9 exemple valide și 7 exemple respinse conform așteptărilor.
- Cazuri matematice sintetice cu rezultate cunoscute: linie dreaptă, inversarea sensului, translație/scalare, rotație, pauze, timestampuri duplicate, anulări, goluri, date insuficiente, suprafețe diferite, succesiuni de trasări invalide, eșantionare geometrică și limita de calcul. Mostrele cursorului nu schimbă indicatorii existenți.
- Chrome cu API real și baze QA separate: traseu full-v1, hover și contact pe toate cele cinci probe, export/import, analiză detaliată, filtrarea evenimentelor, salvare explicită, upload repetat, 409/422, server indisponibil, reduced motion și layout la 1365 și 320 px.
- Loading după suspendare: un loadingTimeout și un trialEnd; fără evenimente târzii după terminare. Fără erori JavaScript sau cereri externe.
- Verificare prin proxy-ul local 5173 după repornire: endpointul nou și /api/analyze acceptă noua captură. Exporturile QA nu au fost salvate în baza participantelor.
- Cele patru sesiuni existente au fost analizate doar pentru compatibilitate și calitatea datelor. Nu au fost folosite pentru ajustarea unor praguri sau ponderi.

## Limite și jurizare

Datele descriu comportamentul înregistrat, nu dovedesc umanitatea. O dispersie mare sau o diversitate mare a direcțiilor nu implică om. Eșantioanele dintr-o singură trasare nu sunt participanți independenți. Distanțele geometrice nu sunt procente de similaritate. Golurile și datele insuficiente produc explicații, nu verdict de bot.

Viteza folosește grila existentă de 50 ms; geometria folosește lungime de arc și comparație la 128 de puncte. Dispozitivul, browserul și executorul agentului influențează datele. Nu estimăm emoții, intenții, tremur fin, presiune sau gaze din datele actuale. Pe telefon nu există hover după ridicarea degetului. Captura periodică nu garantează 20 de eșantioane în fiecare secundă și nu observă fiecare instant fizic.

Separarea reference/weighting/evaluation rămâne obligatorie. Nu combinați lipsa capturii vechi cu imobilitatea și nu folosiți setul de evaluare pentru alegerea noilor indicatori. Nu există garanție de zero false positives. Accesibilitatea universală și adaptarea pentru banking rămân teme documentate, nu funcții pretinse ca implementate.

Calitate: validare comună, teste numerice și captură verificată în browser. Relevanță și UX: utilizatorul vede ce s-a observat și de ce o valoare lipsește. Originalitate: comparație distinctă între formă și proces, cu baza existentă pentru adaptare. Impact: limite explicite și date exportabile pentru validare. Prezentare: demo reproductibil și formulare fără afirmații de acuratețe nevalidate. Textele noi respectă stilul simplu, fără emoji sau elemente decorative de text.

## Revizie ulterioară: text mai mic și schimbări de afișare

La cererea Ioanei, textul devine 20px, față de 32px, și primește markerul `static-distorted-v3-20px`. Se păstrează deformarea statică, lipsa animației și posibilitatea de zoom. Noul contract `contracts/text-display.md` definește snapshotul inițial și schimbările viewport/DPR/VisualViewport. Jurnalul le afișează la Show events for: Text, Event stream: Probe events. Exportul păstrează valorile brute și timpii.

Nu presupunem că numai oamenii măresc textul. Resize nu înseamnă automat zoom, DPR nu este procent de zoom, iar mărirea făcută în afara paginii poate fi invizibilă aplicației. Nu se introduc praguri, puncte de umanitate sau penalizări. Noile reacții la text nu se amestecă cu cele de la v2. Backendul existent acceptă metadatele scalare; nu este necesară o migrare sau schimbarea tokenului.

Captura cursorului invalidează acum ultima poziție și la redimensionarea/deplasarea viewportului vizual, pentru a nu interpreta pozițiile vechi drept observații după zoom.

Verificări suplimentare incluse în totalul final: snapshot inițial, API absent, DPR, pinch scale, panning, deduplicare, export/import, cleanup, invalidarea cursorului și eliberarea mouse/pen/touch. Zoomul nativ desktop prin scurtături nu este verificat manual, la decizia explicită a Ioanei. Scalarea vizuală la 200% a fost verificată separat prin emularea browserului și nu reprezintă un audit WCAG complet.

## Auditul datelor și redundanța

Inventarul complet este în [contracts/data-inventory.md](../../contracts/data-inventory.md). Am corectat o dublare imediată a stării unknown după ridicarea degetului. Testul reproducea observed/unknown/unknown și acum confirmă observed/unknown, fără schimbarea comportamentului mouse/pen sau a probei.

Trasările, eșantioanele viewport și evenimentele de loading se păstrează pentru scopuri diferite, nu se însumează ca observații independente. Repetarea unei poziții held este marcată ca atare. Schimbările identice de afișare sunt deduplicate. Varianța, SD și CV descriu aceleași viteze; sunt rezultate calculate, nu date brute noi și nu contribuții suplimentare la scor. Nicio metrică nouă nu are utilitate de clasificare demonstrată încă.

## Preluare pentru Ana și Gabi

Salvați mai întâi lucrul local prin commit. Pe branchul propriu, codex/capture sau codex/backend:

```bash
git status
git fetch origin
git merge origin/main
```

Nu folosiți reset sau force push. Preluați împreună UI, contracts și api. Reporniți frontendul și backendul; nu sunt dependențe noi sau migrări de bază. Backendul vechi poate respinge cursorSample. Tokenul operator se configurează din nou dacă porniți serverul într-un terminal nou.

- Ana: verifică noul canal pasiv și invariantul din validator; păstrează probele și geometria. Continuă agentul screen-only conform protocolului, cu audit real al instrumentelor. Nu folosi rulările QA ca date de agent.
- Gabi: preia noul endpoint descriptiv și modelele Python autorizate de Ioana. Păstrează cele trei FeatureId și calibrările existente. C4 rămâne verificarea provenienței, compatibilității și împărțirii seturilor înainte de calibrare.

## Începerea colectării umane

Actualizare autorizată ulterior: lotul nou folosește **full-v2**, cu un singur copac simplu și reper de 30 de secunde la ambele desene. Reperul începe la Start drawing și nu oprește desenul. La expirare apare "Finish when you're ready.". Nu amestecați full-v1/full-v2 în calibrare sau evaluare și nu reetichetați exporturile vechi ca full-v2. Detalii: [contract](../../contracts/drawing-guide.md), [predarea reperului](LIVRARE-REPER-DESEN.md). Reporniți backendul după preluarea noii versiuni.

1. Porniți frontendul și backendul din aceeași versiune, conform README. Pe calculatorul de colectare, parcurgeți o verificare tehnică, exportați, reimportați și confirmați Save to server. Excludeți această sesiune din lotul experimental.
2. Pentru primul lot folosiți același calculator, browser, dispozitiv de intrare și dimensiune inițială a ferestrei. Distingeți în evidența operatorului mouse de touchpad, chiar dacă exportul spune mouse. Nu blocați utilizarea zoomului; documentați condițiile de pornire. Dispozitivele/suprafețele diferite se tratează separat la calibrare.
3. Alocați ID-uri pseudonime și setul reference/weighting/evaluation înainte de analiză. Contractul actual cere cel puțin două persoane distincte în fiecare set, șase în total, fără suprapunere. Este minimul tehnic pentru demo, nu validare statistică suficientă.
4. După fiecare sesiune: Export session, Save to server și verificarea confirmării de salvare. Nu închideți pagina dacă apare o eroare. În Lab etichetați exact Session ID cu label=human, participantGroupId stabil pentru aceeași persoană, split-ul prestabilit și auditedVisualOnly=null.
5. Păstrați și încercările anulate/datele incomplete ca atare; nu le transformați în sesiuni complete și nu selectați doar rezultatele care convin. Nu încărcați datele participanților sau tokenul în Git.
6. Înregistrați versiunea Git folosită pentru lot și păstrați exporturile de rezervă în afara Git. Nu modificați stimulii sau captura în mijlocul lotului. Pentru reacțiile la text comparați numai static-distorted-v3-20px; pentru hover cereți markerul viewport-sampled-v1.

Colectarea umană poate începe înainte de agent, conform deciziei Ioanei. Dacă executorul agentului impune ulterior modificări ale probelor, începeți un lot nou comparabil; nu modificați retroactiv datele. Calibrarea și evaluarea adaptivă așteaptă rulări valide de agent și cohorte suficiente. Camera/gaze și cele trei propuneri suplimentare Gabi rămân neimplementate.
