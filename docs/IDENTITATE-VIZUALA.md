# Identitatea vizuală CROCO

Direcție aleasă de Ioana: două elemente complementare, cu aceeași personalitate. Folosim exact imaginile selectate, păstrând transparența și proporțiile. Nu alternăm logo-uri aleatoriu în timpul unei probe.

## Unde apare fiecare

| Element | Fișier | Utilizare |
|---|---|---|
| Logo cu ochi organic și pupilă pătrată albastră | `web/src/assets/croco-wordmark-v1.png` | Antet, navigare și ecranele de probe; dimensiune discretă și poziție stabilă |
| Crocodil hibrid, organic și robotic | `web/src/assets/croco-mascot-v1.png` | Ecranul de început; ulterior tranziții și rezultate, în afara zonei de măsurare |

Ambele imagini sunt PNG raster, nu SVG. Fișierele alese sunt copiate fără modificări din imaginile furnizate de utilizatoare. Nu folosim filtre CSS care le recolorează, nu deformăm proporțiile și nu adăugăm un fundal negru; imaginile au transparență reală. Nu recreăm mascota ca emoji.

Corecție Ioana: logo-ul cu scris folosește pătratul albastru simplu din al doilea O, nu varianta cu pini de cip. Fișierul a fost înlocuit cu imaginea corectă.

## Aspect și atmosferă

- Verde viu pentru partea organică, albastru pentru accentul digital și piersică pentru căldură. Contururi verde închis, fundaluri luminoase și contrast bun.
- Colțuri ușor diferite, contururi ferme și umbre scurte fără blur, inspirate din desenul crocodilului. Imperfecțiunea este vizuală, nu afectează poziția controalelor sau lizibilitatea.
- O singură ilustrație principală pe ecran. Logo-ul mic din antet identifică aplicația, mascota însoțește începutul; evităm repetarea ei pe fiecare card.
- Ecranul de început trebuie să pară o aplicație, nu un slide de prezentare. Folosim o singură coloană centrată: mascota fără panou, titlu, o propoziție și acțiunea principală. Explicațiile, activitățile planificate și acronimul stau în secțiunea extensibilă. Fără listă numerotată de promovare, etichete decorative sau card mare cu starea integrării.
- Textele rămân clare, în engleză, conform STIL.md. Nu sugerăm că desenul trebuie să fie tremurat sau imperfect pentru a trece testul.
- Font de interfață: Trebuchet MS, cu Segoe UI/Arial ca fallback local. Titluri rotunjite, ferme; textul lung păstrează o dimensiune lizibilă. Nu încărcăm fonturi externe pentru această versiune.

## Tokenuri comune

Definite de A în `web/src/styles/app.css`, disponibile pentru B fără schimbarea manifestului:

| Variabilă | Valoare | Rol |
|---|---|---|
| `--ink` | `#123d26` | Text și contururi |
| `--muted` | `#46604c` | Text secundar |
| `--leaf` | `#a7cf62` | Accent organic |
| `--leaf-soft` | `#e0edbc` | Fundalul mascotei |
| `--paper` | `#fffef7` | Panouri luminoase |
| `--peach` | `#ffce95` | Accent cald |
| `--blue` | `#2152bb` | Accent digital/focus |

## Reguli pentru probe și roluri

- **A, Ioana:** deține asseturile, antetul, layoutul, tokenurile și integrarea. Adaptează A1-A5 la această identitate.
- **B, Ana:** poate folosi tokenurile pentru controalele din probe. Nu schimbă suprafața de măsurare, dimensiunile, formula/culoarea funcțională a țintei sau instrucțiunile ca efect al temei grafice. Coordonare cu A dacă o schimbare afectează protocolul.
- **C, Gabi:** nu este necesară nicio schimbare API sau de indicatori pentru această identitate.
- Pe ecranele măsurate nu introducem mascota care urmărește cursorul, animații decorative, sunete sau mesaje reactive. Acestea ar putea influența datele. Reduced-motion rămâne respectat.
- Nu acordăm puncte de umanitate, nu numim un desen „mai uman” și nu transformăm limita unui instrument în eșec al participantului.

## Stare actuală

Revizia de text curentă folosește caractere de 6-8px, cu markerul
static-distorted-v5-6to8px-seeded, la cererea Ioanei după review-ul variantei
de 5px. Distribuția este stabilă pe sesiune; distorsiunea și restul stilului rămân.

Aplicat în A1: logo corect în antet, mascota cu scrisul simplu pe intro, titlu, text scurt și Start funcțional. Nota sub buton explică înregistrarea locală. Proba afișează cerința, suprafața Anei și controalele; rezultatele afișează desenul și replay-ul. Fără mascota decorativă în zona măsurată. Varianta generată care combină crocodilul cu scrisul cu ochi nu a fost selectată și nu este folosită.

A2 păstrează aceeași identitate. Suprafața rămâne identică pentru copac/punct/copac; probele sunt afișate pe rând. În rezultate, Tree 1 este verde continuu și Tree 2 albastru întrerupt, cu legendă textuală pentru a nu depinde numai de culoare. Replay-ul fiecărui copac este separat. Comparația importată apare alături pe desktop și dedesubt pe mobil, cu proveniența neverificată explicită.

A3 folosește panouri simple pentru text și loading, fără elemente decorative în probe. După reviziile de 32px (`static-distorted-v2`) și 20px (`static-distorted-v3-20px`), Gabi a livrat 5px și codul derivat din seed (`static-distorted-v4-5px-seeded`). Ioana a confirmat dimensiunea după review. Rotațiile, înclinările, deplasările fixe și cele două curbe statice sunt păstrate. Textul este greu de citit fără mărire, limită documentată explicit. Nu adăugăm flicker sau animație și nu blocăm zoomul. Observăm schimbările de afișare conform `contracts/text-display.md`, fără a le considera dovadă de umanitate. Cerc simplu în loading, cu X imediat vizibil și rotație oprită la reduced-motion. Analiza apare sub desen; detaliile suplimentare se deschid explicit. Nu folosim procente de umanitate ori indicatoare vizuale de verdict.
