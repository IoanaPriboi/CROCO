# Stilul CROCO

Regula echipei pentru texte: fără emoji, liniuțe lungi sau simboluri decorative folosite în locul unor cuvinte clare. Folosim formulări simple și concrete. AI poate scrie codul; regula privește rezultatul livrat, nu instrumentul de dezvoltare.

Grafica proprie aprobată (logo-ul cu ochi și mascota crocodil) este parte din [identitatea vizuală](IDENTITATE-VIZUALA.md), nu emoji sau text decorativ. Folosim aceeași paletă și aceleași reguli în toată aplicația.

## Unde se aplică

- Interfața aplicației, inclusiv instrucțiuni, butoane, rezultate, erori și stări goale.
- Mesajele returnate de backend și erorile de import/capturare care pot ajunge la utilizator.
- README, ghidurile echipei, slide-urile și textele pregătite pentru prezentare.

## Reguli verificabile

- Nu folosi emoji ca iconuri, titluri, bullets, butoane sau reacții la rezultat.
- Folosește punctuație obișnuită. Înlocuiește liniuțele lungi cu punct, virgulă, două puncte sau cratimă simplă, după sens. Nu introduce săgeți Unicode ori steluțe decorative în textele interfeței.
- Scrie propoziții scurte și specifice acțiunii. Evită textele generice de marketing și exagerările precum "revolutionary", "unlock your humanity" sau "100% accurate".
- Un buton spune ce face: `Start`, `Done`, `Retry`, `Export session`. O eroare spune ce s-a întâmplat și ce poate face utilizatorul.
- Interfața și mesajele backend sunt în engleză; documentația echipei poate rămâne în română. Diacriticele sunt normale și se păstrează.
- Păstrează sintaxa necesară din cod, formule, identificatori și contracte. Regula nu înseamnă eliminarea operatorilor matematici sau transliterarea limbii române.
- Dacă este necesară o pictogramă funcțională, folosește SVG/CSS cu nume accesibil, fără emoji în locul ei. Butonul X din loading rămâne, cu eticheta accesibilă `Close`.

## Exemple de text

| Situație | Text acceptat |
|---|---|
| Brand | `CROCO` / `Human or AI?` / `AI evolves. Verification adapts.` |
| Nume complet | `Challenge-Response Observation for Classifying Operators` |
| Desen | `Draw a tree.` |
| Punct | `Keep your pointer on the moving dot.` |
| Import nevalid | `This file is not a valid CROCO session. Choose another JSON file.` |
| Backend indisponibil | `Analysis is unavailable. You can still export your session.` |
| Date insuficiente | `Not enough data to calculate this result.` |
| Proveniență import | `Imported session: provenance not verified.` |

Mesajele descriptive pot fi adaptate situației. Nu modifica identificatorii sau structura răspunsurilor pentru a schimba stilul.

## Responsabilități

- **A:** toate ecranele, navigarea, rezultatele și prezentarea; revizuiește textele la A1-A5.
- **B:** controalele probelor, erorile de import și calibrare; verifică la B0-B4.
- **C:** `message`, `reason`, erori API și runbook; verifică la C0-C4. Codurile tehnice stabile rămân cele din contract.
- **Toate:** înainte de handoff, citesc textele introduse și confirmă că respectă regulile. La demo verifică și [criteriile de jurizare](CRITERII-DE-JURIZARE.md).
