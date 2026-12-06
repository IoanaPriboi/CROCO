# Publicarea interfeței pentru colectare prin fișiere

Actualizare 6 decembrie 2026: site-ul folosește acum modul public cu scor Render.
Sesiunea este trimisă pentru analiză și nu este salvată de aplicație pe server.
Exportul JSON rămâne disponibil. [Configurația curentă și verificările](SCOR-ONLINE.md).
Instrucțiunile de mai jos descriu modul collection anterior, fără trimitere la API,
care rămâne disponibil ca alternativă explicită de build.

Site public: https://croco-aingels.netlify.app/.
Pe 6 decembrie 2026 a fost publicat buildul full-v3 din commitul
ef3f3fb, cu textul v5 de 6-8px și codul pe sesiune. Verificări locale: traseu complet,
export/reimport identic, zero cereri API și zero erori JavaScript într-un browser
fără autentificare. Cele cinci fișiere publice au fost verificate prin SHA256
ca identice cu buildul testat. Verificarea este QA, nu date de participant.
Detalii: [integrarea textului și C4](LIVRARE-INTEGRARE-TEXT-C4.md).

Modul collection păstrează full-v3, probele, timpii, suprafețele, capturarea,
exportul/importul și replay-ul. Schimbă numai informarea despre stocare și
ascunde Lab, analiza Python și Save to server. Nu trimite sesiuni la API.
Datele rămân în memoria paginii până la export. Refresh sau închiderea paginii
înainte de export pierde sesiunea nesalvată.

## Pregătire și publicare

Din web/, cu dependențele deja instalate:

```powershell
npm run build:collection
```

Rezultatul este web/dist-collection/. Publicați numai acest folder, cu
index.html și assets/, prin https://app.netlify.com/drop. Nu încărcați repository-ul,
api/data/, .work/, fișiere .env sau JSON-uri ale participanților.
Este un deploy manual static, fără conectarea GitHub și fără backend online.
La actualizare reconstruiți și încărcați folderul în același proiect Netlify.
Nu modificați probele în timpul lotului de colectare.

Revizia full-v3 schimbă numai traseul punctului față de full-v2. Importurile vechi
rămân utilizabile cu protocolul lor original. Nu le redenumiți și nu le combinați
la calibrare. Actualizarea codului local nu actualizează automat site-ul Netlify.
După încărcarea noului build, verificați protocolId full-v3 în primul export de test.

Pentru verificare locală a buildului: din web/, npm run preview -- --outDir dist-collection.
Aceasta nu publică un link pe internet. npm run dev și npm run build rămân
modurile complete pentru operator, cu backendul local.

## Colectare și centralizare

1. Verificați linkul public de pe alt calculator: traseu complet, export JSON
   și reimport în aplicația locală. Nu folosiți verificarea tehnică drept participant.
2. Atribuiți fiecărei persoane un ID unic, precum I_H01/A_H01/G_H01, și un split.
   Aceeași persoană păstrează ID-ul și splitul pentru ambele sesiuni.
3. Trimiteți codul și linkul. Cereți două sesiuni, export după fiecare și
   trimiterea ambelor fișiere împreună cu codul și dispozitivul folosit.
   Numele fișierului poate include S1/S2; nu modificați JSON-ul.
4. Operatorul importă JSON-ul în aplicația locală, alege Save to server, verifică
   confirmarea și apoi etichetează exact Session ID în Lab.
5. Nu deduceți eticheta Human doar din faptul că fișierul a venit printr-un link.
   Păstrați evidența provenienței și a încercărilor incomplete.

Publicarea nu elimină diferențele de dispozitiv. Calibrarea cere același protocol,
inputMode și dimensiuni efective ale suprafeței. Păstrați condiții consecvente și
tratați înregistrările incompatibile separat. Nu redenumiți full-v1 în full-v2.
Agentul viitor trebuie să folosească aceeași versiune și condiții comparabile.

Modul susține calitatea prototipului și UX prin exportul fără dependență de server,
și impactul prin colectare la distanță. Nu dovedește acuratețea clasificării sau
accesibilitate universală. Codul pentru probe, contractele și backendul sunt neschimbate.

## Verificări locale ale primei versiuni collection (full-v2)

- 176 teste frontend trecute; TypeScript și build collection trecute.
- După alegerea modului Vite collection, cele 7 teste de integrare A2 au fost rerulate și au trecut.
- Chrome headless, build static fără proxy/backend: toate cele cinci probe,
  export/reimport identic, zero cereri API și zero erori JavaScript.
- Rularea este QA cu acces DOM, nu o sesiune validă de agent. Exporturile QA
  sunt numai în .work/ și nu au fost salvate în baza participanților.
- Folderul publicabil conține numai index.html și patru asseturi CSS/JS/PNG.
- La prima versiune, publicarea și verificarea linkului extern rămâneau de făcut.

Pentru revizia full-v3, folosiți verificările și pașii din
[LIVRARE-PUNCT-RANDOM](LIVRARE-PUNCT-RANDOM.md). Linkul public redenumit a fost
verificat fără cont Netlify după publicarea full-v3.
