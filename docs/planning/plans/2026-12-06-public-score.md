# Publicarea scorului v3

Obiectiv: rezultatul real pe site-ul Netlify, calculat de Python cu configurația
fixă existentă. Cererea Ioanei autorizează pregătirea și publicarea; contul de
găzduire rămâne de ales/configurat. Păstrăm schimbarea mică.

Design: un serviciu HTTP separat expune numai health și analyze-v3. Refolosește
validarea și motorul existent, fără Lab, SQLite, recalibrare sau salvare. Un export
al configurației păstrează regulile/ponderile și elimină înregistrările, rezultatele
individuale și identificatorii excluși. Versiunea și rezultatul numeric rămân identice.
Frontendul are un mod public cu scor și export, fără controalele operatorului.
Cererea merge direct prin HTTPS la backend, cu CORS pentru site-ul Netlify,
pentru a permite pornirea lentă a unui serviciu gratuit fără limita proxy-ului.

Opțiuni discutate: Render poate rula aplicația Python existentă; Firebase necesită
Cloud Run sau adaptare la Functions și facturare activată. Ioana a ales ulterior
un server Oracle nou. Pregătim Ubuntu, serviciu systemd și HTTPS cu Caddy.
Contul Oracle este în curs de creare; nu activăm costuri. Implementarea serviciului
este independentă de furnizor.

- [x] Teste: configurație fără date personale, egalitate exactă cu motorul local,
  rute administrative absente, date invalide respinse, niciun cache de sesiuni.
- [x] Serviciu public și exportul configurației, fără modificarea formulelor.
- [x] Mod public frontend, informare despre trimiterea datelor, export păstrat.
- [x] Teste frontend/backend și build, verificare în browser cu backend real.
- [x] Publicare backend după accesul la cont; verificare HTTP, apoi Netlify.
- [x] Predare cu URL, verificări și limitări. Telefoanele/touch nu primesc un scor
  de mouse inventat; păstrăm incompatibilitatea explicată.

Decizie ulterioară: Ioana a ales Render după blocarea înscrierii Oracle.
Backendul este https://croco-6vo2.onrender.com; publicarea și verificările sunt
descrise în docs/echipa/SCOR-ONLINE.md. Codul motorului nu a necesitat schimbări.
