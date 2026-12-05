# CROCO - context și decizii curente

Tema: în anul 2080, CAPTCHA tradițional nu mai separă oamenii de AI. Construim o aplicație care explorează această graniță. Avem trei persoane, 15 ore de dezvoltare, experiență limitată și putem utiliza AI. Mentorii trebuie să vadă un prim prototip la **18:00, 5 decembrie 2026, ora României**.

Fiecare rol urmărește propriul START. Implementarea respectă [cele cinci criterii de jurizare](CRITERII-DE-JURIZARE.md) și [regulile de stil](STIL.md): texte simple, fără emoji, liniuțe lungi sau simboluri decorative. Folosirea AI pentru dezvoltare rămâne permisă.

## Ideea

Observăm cum este realizată o probă, nu doar răspunsul final. Comparăm sesiuni umane cu sesiuni reale ale unui agent vizual. Dacă un indicator separă mai slab agenții de oameni, contribuția sa scade în configurația recalibrată. Aceasta este o ipoteză experimentală de demonstrat, nu un sistem de securitate validat.

## Traseul complet

1. Camera/calibrarea - opțională, extensie după MVP. Refuzul nu penalizează.
2. Copac 1 - un singur copac simplu; desen liber, pointer și timpi. În full-v2, reper vizibil de 30 de secunde de la Start drawing, fără oprire sau penalizare la expirare.
3. Urmărirea punctului - 20 secunde. În full-v3, traseul variază pe sesiune/reîncercare, cu două salturi între 6-8 și 13-15 secunde și limite fixe de mișcare. Versiunile anterioare păstrează salturile la 7 și 14 secunde. Urmărim pointerul; privirea poate fi adăugată ulterior. Vezi [contractul punctului](../contracts/random-tracking.md).
4. Copac 2 - aceeași cerință și același reper opțional, fără primul desen afișat. Sesiunile full-v1/full-v2/full-v3 au calibrări separate.
5. Text static distorsionat, caractere de 6-8 CSS px, cu un cod de șase caractere diferit pe sesiune, derivat din challengeSeed, în revizia static-distorted-v5-6to8px-seeded; acceptăm orice încercare nevidă. Observăm schimbările de afișare fără a deduce umanitatea din zoom.
6. Loading cu cerc, X vizibil imediat, închidere automată în maximum 12 secunde. Nu blocăm utilizatorul ca să obținem frustrare.
7. Rezultate - copaci suprapuși, redare/timeline, import și comparație cu agentul.

Fără flash-uri. Respectăm preferința de reducere a mișcării în efectele decorative. Probele vizuale/motorii obligatorii au limite de accesibilitate pe care le declarăm. Lipsa unei reacții vizibile nu dovedește că cineva este AI; răbdarea nu este un separator garantat.

## Tehnologii și date

React + TypeScript + Vite, Canvas/Pointer Events; Python + FastAPI + SQLite. Frontendul funcționează local cu export/import înaintea integrării backendului. Salvăm evenimente din aplicație: coordonate, timpi, strokes, editări, focus/visibility/resize. Nu colectăm istoricul navigării sau cookie-uri externe. Camera, dacă încape în timp, este procesată local fără stocarea video; nu analizăm emoții.

## Agent și adaptare

Agentul participă prin ecran/mouse/tastatură, într-o sesiune separată. Încercăm o strategie normală și una informată despre probe. Nu generăm artificial înregistrări și nu prezentăm un script cu acces la DOM drept agent vizual.

Indicatori experimentali: variația vitezei la primul copac, schimbarea relativă a vitezei mediane între copaci, eroarea mediană pointer-țintă. Formulele exacte sunt în [contracts/features.md](../contracts/features.md), iar [contracts/README.md](../contracts/README.md) definește schema, componentele și API-ul. Aceste fișiere sunt sursa tehnică actuală.

Pentru fiecare indicator, `w = max(0, D - F) / 3`, unde D este rata de semnalare a agentului și F rata alarmelor false la oameni. La adaptare, D este media ratelor celor două strategii de agent. Nu renormalizăm ponderile. Folosim seturi reference/weighting/evaluation separate. Gaze, text și loading au pondere zero. Fără date suficiente, afișăm indicatorii disponibili și limitarea, nu o probabilitate inventată.

## Ordinea priorităților

Demo de la 18:00: desen real -> rezultat vizual -> export/import. Dacă merge, copac/punct/copac și comparație reală cu agentul. Restul celor 15 ore: traseu complet, backend, apoi adaptare; camera ultima. După ora 12 de dezvoltare înghețăm funcțiile și testăm/prezentăm.
