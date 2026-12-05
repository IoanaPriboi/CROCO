# Livrare A3: text, loading și backend

Rol A, Ioana, branch `codex/ui`. A2 a fost validat și publicat pe `main` și `codex/ui` la `80bca3f`; copia Desktop este sincronizată cu acesta. Backendul Gabrielei a fost integrat local din `3facffa`, prin merge `e5d16ab`, fără modificarea fișierelor C.

**Stare:** A3 este local, în așteptarea validării Ioanei înainte de push. Serverul de lucru folosește checkout-ul Documents/ChatGPT/hackITall; Desktop rămâne fallback A2.

## Ce funcționează

- Protocol live `full-v1`: tree1 -> tracking -> tree2 -> text -> loading -> results. Importurile A1/A2 rămân utilizabile.
- Textul este exact `CROCO8`, 32px, cu transformări statice ușoare și contrast bun. Orice răspuns nevid după trim este acceptat, inclusiv paste și răspuns greșit. Caracterele introduse nu apar în evenimente, export sau cererea API; numai inputType, lungime și isDeletion.
- Text/loading încep la afișarea panoului. StrictMode nu dublează trialStart. Visibility/resize sunt înregistrate fără invalidarea acestor două probe.
- Loading are cerc, X vizibil imediat și termen de 12000ms. Click/timeout folosesc aceeași protecție de finalizare. Se înregistrează loadingClose sau loadingTimeout și un singur trialEnd. Timpii nu sunt opriți când tabul este ascuns; dacă browserul întârzie callbackul, se păstrează timpul efectiv. Reduced-motion oprește rotația decorativă.
- Stop produce o sesiune incompletă, inclusiv în text/loading. Cleanup oprește timerul și listenerii, fără finalizare ulterioară.
- Rezultatele cer analiza automat, inclusiv pentru comparația importată. Clientul folosește numai endpointuri relative. Afișează valorile backendului sau motivul indisponibilității, mesajul și configurația când există. Nu recalculează indicatorii sau ponderile.
- Save to server este explicit și folosește PUT fără token operator. Salvarea nu înlocuiește sesiunea locală; conflictul 409 este afișat, nu suprascris. Analiza singură nu salvează sesiunea.
- Server indisponibil, HTTP 409/422, JSON invalid, răspuns pentru alt ID sau valoare numerică nevalidă păstrează exportul și permit reîncercarea. Cererile au timeout de 10 secunde. Răspunsurile întârziate nu actualizează alte sesiuni.
- Ecranul de început explică trimiterea pentru analiză și salvarea opțională. Importul nu dovedește proveniența de agent; această etichetare rămâne în laborator.

## Fișiere și interfețe A

- `screens/Text.tsx`, `Loading.tsx`, `usePanelTrial.ts`: lifecycle și interacțiunile celor două probe noi.
- `screens/SessionFlow.tsx`, App, Start și `session.ts`: integrarea `full-v1` și informarea despre date.
- `api/client.ts`: `analyzeSession(Session): Promise<AnalysisResult>` și `saveSession(Session): Promise<SaveResponse>`, cu validarea răspunsurilor.
- `results/AnalysisPanel.tsx`, SessionPanel și stilurile comune: rezultate reale, retry și salvare.
- Teste pentru probe/client/rezultate și extinderea integrării A2 cu traseul full-v1. Nicio dependență frontend nouă, schimbare de schema sau modificare de modul B/C.

## Verificări

- Teste frontend pentru traseul complet sub StrictMode, text fără caractere exportate, paste, input gol, X imediat, timeout, click și timeout simultan, Stop, unmount și tab ascuns cu ceas controlat.
- Teste client pentru 200/409/422, deconectare, timeout, răspuns invalid sau pentru alt ID și overflow numeric. Teste UI pentru retry, salvare explicită, conflict și răspuns întârziat.
- 121 de teste frontend trecute în 19 fișiere, typecheck și build de producție trecute. Revizia finală a găsit și corectat acceptarea unui overflow numeric din răspunsul API; testul a demonstrat eroarea înainte de corecție și trece după activarea validării numerelor finite.
- Backendul nemodificat: 159 teste trecute pe Python 3.14.3, cu un avertisment de depreciere Starlette/httpx din dependențe. Acesta nu afectează rezultatele testelor; manifestul C nu a fost modificat.
- Chrome real cu API oprit: cinci probe, export valid, X, fără caracterele introduse în JSON. API pornit: Retry analysis afișează trei indicatori numerici calculați în Python; indexul rămâne null fără calibrare. Save, upload identic repetat 200, conflict 409 și payload nevalid 422 verificate.
- A doua sesiune verifică timeoutul și comenzi de suspendare/reluare Chrome; apare un singur loadingTimeout și un trialEnd. Timp efectiv observat: aproximativ 12009ms, fără a-l rescrie artificial la 12000.
- Capturi inspectate pentru text, loading și rezultate, pe desktop și mobil 320px. Fără overflow, erori JavaScript sau cereri externe. Reduced-motion verificat pe cerc.
- QA browser rulează pe porturile separate 5174/8001, cu SQLite separat în `.work/`. Folosește DOM, nu este agent vizual și nu reprezintă participanți. Exporturile QA sunt ignorate de Git și excluse din seturile experimentale.
- Revizie inline pe contract și implementare, fără agenți suplimentari, conform regulii echipei. Textele UI sunt în engleză, fără emoji sau liniuțe decorative.

## Reverificarea integrării cu Gabi, 5 decembrie 2026

- `git fetch origin` confirmă că `origin/codex/backend` este încă la `3facffa`, deja inclus în merge-ul local `e5d16ab`. Fișierele din `api/` sunt identice cu branch-ul Gabrielei. Contractele comune nu au fost modificate.
- Testele au fost rulate din nou: 121 frontend, 159 backend, typecheck/build și verificarea schemelor/fixtureurilor trec. Backendul păstrează un avertisment de depreciere din dependențele Starlette/httpx.
- Serverul local răspunde cu `status: ok` atât direct pe portul 8000, cât și prin proxy-ul interfeței pe portul 5173.
- Reverificarea Chrome a trecut pe două sesiuni complete: export fără server, Retry după pornirea API-ului, trei indicatori numerici, salvare explicită, repetare 200, conflict 409 și payload nevalid 422. X și timeoutul produc câte o singură finalizare; timeoutul observat în această rulare a fost aproximativ 12006ms. Capturile text/rezultate au fost inspectate. Datele de QA rămân separate de participanți; nu a fost necesară o corecție de cod.
- Cele trei propuneri din mesajul Gabrielei nu sunt implementate: sumarul din `EvaluationResponse`, endpointul `GET /api/lab/configs` și modul pilot cu participanți comuni între seturi. Ele privesc laboratorul A4 și nu blochează analiza/salvarea din A3.
- Recomandare pentru coordonarea A4, nu aprobare sau schimbare de contract: sumar calculat în Python și listă de configurații cu starea activă pentru fiecare cohortă compatibilă. Pilotul necesită o decizie comună inclusiv cu Ana, separare explicită de modul strict și interdicție pe server de activare pentru `/api/analyze`.
- În branch-ul publicat există template-ul HANDOFF; cererea detaliată menționată în mesaj nu este prezentă în fișierele publicate. Nu deducem câmpuri noi de contract dintr-un rezumat.

## Validare locală și demo

1. Pornește frontendul și backendul conform README. În aplicație, New session începe noul protocol; o sesiune deja începută păstrează protocolul ei.
2. Desenează, urmărește punctul 20 de secunde și desenează din nou.
3. Introdu textul, Submit, apoi X. La o altă rulare așteaptă închiderea automată.
4. Arată suprapunerea, replay-ul, cele trei valori sau explicațiile pentru date insuficiente. `No compatible calibration available.` este normal înainte de A4.
5. Exportă JSON și, dacă dorești păstrarea pe server, apasă Save to server. Fără server, exportul rămâne disponibil; după pornire poți relua analiza.

## Limite și următorul pas

Indicii, când există o configurație compatibilă, sunt experimentali, nu procente de umanitate sau verdict. Textul și loading-ul au pondere zero. Backendul C3 este prezent, dar interfața laboratorului, etichetarea și configurarea ponderilor se integrează în A4. Camera și rulările reale de agent nu fac parte din A3.

Sesiunile nesalvate/neexportate se pierd la închiderea paginii. Salvarea persistă pe server, dar recuperarea/listarea sesiunilor este în laboratorul A4. Probele rămân vizuale/motorii și nu oferă accesibilitate universală.

**Criterii susținute:** calitate prin traseu și erori verificate; relevanță/UX prin probe consecvente și date explicate; originalitate prin observația interacțiunilor și suprapunere; impact prin analiză și persistență modulară; prezentare prin demo online/offline. Nu se promite performanță validată de clasificare.
