# Criteriile de jurizare CROCO

Sursa: afișul hackathonului furnizat de echipă. Fiecare dintre cele cinci criterii are scor 1-5. Afișul nu precizează ponderi diferite sau formula agregării; nu inventăm una. Listele de mai jos sunt modul nostru de a urmări criteriile, nu cerințe suplimentare atribuite organizatorilor. Nota finală aparține juriului.

Toate trei citesc acest document înainte de implementare și îl verifică înainte de demo. Fiecare livrare menționează criteriul susținut și dovada concretă. Respectați și [regulile de stil](STIL.md). Aceste verificări nu cer funcții noi peste planul de 15 ore.

## 1. Calitatea prototipului

**Din afiș:** funcționalitate și viabilitate tehnologică.

**Dovada urmărită:** traseu real, repetabil, date corecte și comportament clar la erori.

- [ ] Aplicația pornește folosind README și parcurge versiunea prezentată fără intervenții în cod.
- [ ] Capturarea, exportul, importul și redarea păstrează datele reale. Indicatorii prezentați sunt verificați.
- [ ] Stop, Retry, resize, server indisponibil și date invalide nu produc pierdere tacită sau scor inventat.
- [ ] Build/test frontend și pytest backend trec pentru modulele livrate. Avem export de rezervă și o versiune stabilă.

**Responsabile:** A0-A3/A5, B0-B2, C0-C2/C4. **La prezentare:** demo live și explicație scurtă a arhitecturii.

## 2. Relevanța față de temă și UX

**Din afiș:** cât de bine testează granița om vs AI.

**Dovada urmărită:** utilizatorul înțelege probele, iar comparația se bazează pe interacțiunile înregistrate.

- [ ] Instrucțiuni clare în engleză, progres vizibil, butoane consecvente, Stop/Retry și rezultate explicabile.
- [ ] Comparație cu o rulare reală a agentului vizual, dacă instrumentele permit; limitările sunt consemnate.
- [ ] Numai sesiuni compatibile sunt comparate. Lipsa datelor nu este rezultat negativ și nu inventăm probabilități de umanitate.
- [ ] Fără flash-uri; contrast bun, text lizibil, focus vizibil și controale operabile din tastatură. Reduced-motion pentru efectele decorative.
- [ ] Camera opțională, fără penalizarea refuzului. Declarăm că probele vizuale/motorii obligatorii nu rezolvă accesibilitatea pentru toate persoanele.

**Responsabile:** A1-A3/A5, B1-B4, C1/C3. **La prezentare:** ce observă fiecare probă și ce nu poate demonstra. Răbdarea sau un desen diferit nu dovedesc singure că participantul este om.

## 3. Originalitate

**Din afiș:** idee creativă și distinctivă.

**Dovada urmărită:** două desene libere, observația interacțiunii, agent testat prin ecran și ponderi care se pot schimba.

- [ ] Suprapunerea și redarea folosesc sesiuni reale, fără interpretare psihologică.
- [ ] Agentul normal și informat au rulări și instrumente documentate separat.
- [ ] Ponderile sunt explicate prin D și F; comparația înainte/după folosește date suficiente și evaluare separată.
- [ ] La checkpoint, adaptarea încă neimplementată este numită pasul următor. Exemplele sintetice sunt etichetate separat.
- [ ] Identitatea CROCO susține adaptarea. Nu pretindem că metoda este unică în lume fără o verificare separată.

**Responsabile:** A2/A4, B3, C3. **La prezentare:** mecanismul de adaptare este diferențiatorul, nu faptul că AI a scris codul.

## 4. Impact

**Din afiș:** utilitate și posibilitate de extindere.

**Dovada urmărită:** utilizare concretă și extindere realistă, cu limitele pilotului explicate.

- [ ] Utilizare imediată explicată: laborator pentru evaluarea probelor comportamentale pe oameni și agenți vizuali, înaintea unei eventuale integrări de verificare anti-abuz.
- [ ] Format comun de date, module separate și configurații versionate permit repetarea și extinderea experimentului.
- [ ] Direcții ulterioare: alte probe, mai mulți participanți/agenți, alternative accesibile, validare independentă. Acestea nu devin taskuri noi pentru cele 15 ore.
- [ ] Fără istoric/cookie-uri externe, video salvat sau date personale în Git. Explicăm eșantionul și limitele.
- [ ] Nu prezentăm pilotul drept sistem de securitate gata să blocheze accesul persoanelor reale.

**Responsabile:** toate; A explică utilizarea, B măsurarea, C extinderea și validarea. **La prezentare:** un caz de utilizare și doi pași următori.

## 5. Prezentarea finală

**Din afiș:** claritate și comunicare.

**Dovada urmărită:** demo coerent, în care fiecare membră poate explica propriul modul.

- [ ] A prezintă problema, traseul și rezultatele; B datele și agentul; C ponderile, evaluarea și limitele.
- [ ] Fir clar: problema, demonstrația, observația, adaptarea, utilizarea și limitele. Branding și texte consecvente, conform STIL.md.
- [ ] Două repetiții și export de rezervă. O rulare anterioară este numită ca atare, nu prezentată drept live.
- [ ] Spunem exact ce este implementat, ce este planificat și care date sunt sintetice.
- [ ] Fiecare explică în 30 de secunde ce intră în modulul ei, ce produce și ce nu dovedește rezultatul.

**Responsabile:** A5, B3, C4 și toate pentru repetiție. **La 18:00:** folosim structura scurtă din DEMO-18, fără să pretindem finalizarea extensiilor.

## Verificare comună înainte de prezentare

| Criteriu | Dovada concretă disponibilă | Limită rămasă | Cine prezintă |
|---|---|---|---|
| Calitatea prototipului | De completat cu ce există efectiv | De completat | A, B, C |
| Relevanță și UX | De completat | De completat | A, B |
| Originalitate | De completat | De completat | B, C |
| Impact | De completat | De completat | A, C |
| Prezentare finală | Repetiții și scenariu verificat | De completat | Toate |

Completăm cu dovezi, nu cu note autoacordate. Nu promitem punctaj maxim; pregătim o demonstrație care permite evaluarea fiecărui criteriu.
