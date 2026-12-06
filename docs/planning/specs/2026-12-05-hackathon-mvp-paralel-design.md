# CROCO - specificație pentru dezvoltare incrementală

> **Start curent:** Citește mai întâi `README.md`, `AGENTS.md` și `docs/DEMO-18.md`. Interfața este integral în engleză. Demo-ul intermediar este la 18:00, 5 decembrie 2026, ora României; calendarul pe 15 ore de mai jos descrie dezvoltarea completă, nu termenul acestui checkpoint.

## Decizia actuală

Construim un MVP fără cameră, apoi adăugăm funcții numai peste o versiune funcțională. Trei persoane lucrează pe module distincte în 15 ore de ceas. Primul obiectiv este o comparație vizuală reală om-agent, nu un scor sau gaze tracking. Contractele implementabile sunt în `contracts/`, taskurile și instrucțiunile în `docs/echipa/START-*.md`, calendarul comun în plan. Documentul Word anterior rămâne context, nu ordinea curentă de execuție.

## Versiunile produsului

- V0, ora 2: un copac, capturare, redare, export și prima încercare a agentului.
- V1, ora 5: copac 1 -> punct -> copac 2 -> rezultate; suprapuneri, import/export și comparație vizuală cu o sesiune a agentului. Fără scor.
- V2, ora 7: adăugăm text static distorsionat -> loading cu cerc/X/maximum 12 secunde înainte de rezultate; backendul minimal salvează sesiunile. Aceasta este baza demo-ului.
- V3, ora 11: analiză pe server, ponderi, seturi separate și rezultate reale înainte/după. Fără dovezi suficiente, recalibrarea rămâne indisponibilă sau demonstrată separat pe date sintetice etichetate.
- V4, numai dacă V2 este stabilă și nu există blocaje de integrare: experiment WebGazer în ora 11-12, maximum 60 minute. Mai întâi numai proba cu punctul. Camera nu este necesară pentru livrare și nu înlocuiește testarea finală.

## Constrângeri globale

- Probele comportamentale ale versiunii active sunt obligatorii; abandonul înseamnă incomplet, nu bot.
- Copacii au aceeași cerință, fără afișarea primului în timpul celui de-al doilea. Nu interpretăm psihologic desenele.
- Textul este static, distorsionat ușor, mare și contrastant; Submit acceptă o încercare nevidă, inclusiv greșită.
- Loading-ul folosește un cerc, fără procent; X de la început și timeout maximum 12 secunde.
- Camera este bonus; refuzul sau datele slabe nu penalizează participantul. Nu salvăm video.
- Gaze, transcrierea și loading-ul au pondere zero în cele 15 ore.
- Agentul primește numai capturi de ecran și folosește mouse/tastatură; audităm respectarea protocolului.
- Comparația principală folosește oameni cu mouse și agent cu mouse. Touch/tastatură sunt marcate separat.
- Probele vizuale/motorii obligatorii nu sunt universal accesibile; nu pretindem că această limită este rezolvată.
- Fără sunet, giroscop, multiplayer, conturi, cookie-uri de reputație sau antrenarea unui model.
- La ora 12 nu se mai adaugă funcții. Ultimele trei ore sunt pentru verificare, corecturi și prezentare.

## Arhitectura

Frontend React + TypeScript + Vite; Canvas și Pointer Events. Backend Python + FastAPI + SQLite. MVP-ul funcționează local cu export/import fără server; rezultatele numerice au o singură implementare, în Python. Frontendul arată comparațiile vizuale din datele brute și afișează „analiză indisponibilă” când serverul nu răspunde, fără a inventa scoruri sau a duplica algoritmii.

Backendul are stocare la finalul sesiunii, listare protejată pentru laborator, analiză și recalibrare. Reducem API-ul față de propunerea Word: nu avem încărcare pe fiecare probă și conturi. Păstrăm în browser evenimentele până la confirmarea salvării; exportul JSON este rezerva. Configurațiile și etichetele de laborator sunt administrate de echipă, nu de participant. SQLite necesită disc persistent dacă serviciul este publicat; demo-ul local rămâne rezervă.

Alternative: agent propriu integrat și backend complex cresc riscul de depășire a timpului; MVP doar cu server ar bloca interfața. Alegem backend mic, independent și conectat după V1, cu o singură implementare a calculelor.

## Analiza

Trei indicatori: variația vitezei la copac 1; diferența relativă între vitezele mediane ale copacilor; eroarea mediană pointer-țintă. Formulele și tratarea datelor lipsă sunt definite în `contracts/features.md`, cu implementare unică în Python. Schema/evenimentele/API-ul sunt în `contracts/README.md` și `contracts/types.ts`. Reguli din oameni reference; ponderi din weighting; evaluare pe evaluation neatins. Aceeași persoană umană nu apare în splituri diferite.

Pentru fiecare indicator: D este rata de semnalare a agentului, F rata alarmelor false la oameni; pondere=max(0,D−F)/3. La configurația adaptată D este media ratelor pentru agentNormal și agentInformed. Nu normalizăm suma la 1 și nu numim indicele probabilitate. Indice complet numai cu toate trei valorile valide și protocol comparabil. Calculele nu consumă eticheta sesiunii evaluate.

## Criteriul de livrare

V2 stabilă cu sesiuni umane și ale agentului reale, export/import, comparație vizuală și date corecte. V3 este prioritatea distinctivă după V2; camera este ultima. Limitele instrumentului agentului, datele insuficiente și lipsa unei îmbunătățiri se raportează sincer. Fiecare versiune are protocolId separat; nu amestecăm probe modificate în aceeași evaluare.
