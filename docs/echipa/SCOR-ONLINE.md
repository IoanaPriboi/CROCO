# Scorul online: Netlify și Oracle

Stare: cod verificat local și pregătit pentru publicare; serverul Oracle și URL-ul HTTPS
nu există încă. Site-ul public rămâne în modul collection până verificăm backendul.
Nu publica un build cu URL-ul de test scoring.example.

Verificări locale: 256 teste backend și 206 teste frontend trecute, TypeScript,
buildurile local/collection/public. În Chrome, buildul public a afișat răspunsul
real Python pentru o sesiune QA cu indicatori lipsă și pentru o sesiune existentă
cu scor 0.000. Transferul a fost exclusiv pe localhost; exportul a rămas identic,
fără controale Lab/salvare și cu o singură cerere analyze-v3. HTTPS-ul Oracle,
serviciul systemd și publicarea Netlify nu sunt încă verificate.

## Ce publicăm

`app.public:app` expune numai GET /api/health și POST /api/analyze-v3. Folosește
același motor Python și aceeași configurație adapted ca aplicația locală. Nu
recalibrează, nu creează SQLite, nu expune Lab și nu păstrează cache de sesiuni.
Cererea este validată și limitată la 5 MiB. Răspunsurile au Cache-Control: no-store.

`api/config/behavioral-v3.public.json` conține parametrii agregați ai configurației
behavioral-v3-8437aea9bf9f233f. Înregistrările, evaluările individuale și excludedIds
au fost eliminate. Acesta nu este raportul privat și nu îl înlocuiește în Lab.
Scriptul reproductibil, fără recalibrare:

```powershell
api/.venv/Scripts/python.exe api/scripts/export_public_config.py api/data/behavioral-v3.json api/config/behavioral-v3.public.json
```

Nu copia api/data/, demo/private/, tokenuri sau raportul original pe server/Git.
Configurația publică este doar pentru calcul, nu pentru o nouă analiză statistică.

## Crearea instanței

După crearea contului Oracle, în regiunea principală: Compute, Instances,
Create instance. Alege Ubuntu 24.04, o instanță marcată Always Free eligible.
Pentru Ampere A1: 1 OCPU și 6 GB RAM sunt suficiente pentru demo; păstrează
volumul de boot implicit și verifică limitele disponibile în cont. Nu alege
o resursă plătită dacă lipsește capacitatea gratuită.

Este necesar un subnet public cu adresă IPv4 publică și cheie SSH. Păstrează
cheia privată local, fără a o trimite în chat. Permite TCP 22 numai de la IP-ul
operatorului, iar 80 și 443 pentru vizitatori. Verifică atât regulile OCI, cât și
firewall-ul Ubuntu; nu dezactiva firewall-ul. Portul Python 8000 rămâne local.

## Instalare pe Ubuntu

După commit, pachetul de cod poate fi creat pe laptop fără niciun fișier privat:

```powershell
git archive --format=tar.gz -o .work/croco-public.tar.gz HEAD api/app api/config contracts deploy/oracle
```

Transferă arhiva prin SCP folosind cheia locală. Extrage într-un director nou
`/opt/croco` pe server. Nu suprascrie o instalare existentă fără verificare.
Comenzile următoare sunt pentru acea instalare nouă, pe server, nu pe laptop:

```bash
sudo apt-get update
sudo apt-get install -y python3-venv caddy
sudo useradd --system --no-create-home --shell /usr/sbin/nologin croco
sudo python3 -m venv /opt/croco/.venv
sudo /opt/croco/.venv/bin/pip install -r /opt/croco/deploy/oracle/requirements.txt
sudo cp /opt/croco/deploy/oracle/croco-api.service /etc/systemd/system/croco-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now croco-api
curl --fail http://127.0.0.1:8000/api/health
```

Rezultatul așteptat: status ok și configVersion behavioral-v3-8437aea9bf9f233f.
Dacă există deja utilizatorul croco, nu îl recrea. Serviciul rulează cu acces de
citire la cod/configurație, fără salvare de date. Limita de concurență poate răspunde
503 la aglomerație; utilizatorul păstrează exportul și poate reîncerca.

## HTTPS și interfață

Folosește un domeniu/subdomeniu îndreptat spre IP-ul public al VM-ului. Pentru demo,
dacă nu există un domeniu propriu, `croco.IP-PUBLIC.sslip.io` rezolvă acel IP;
acest DNS gratuit extern este o dependență de demo. Înlocuiește domeniul exemplu
din deploy/oracle/Caddyfile.example cu cel real, verifică rezoluția DNS, apoi
instalează configurația în /etc/caddy/Caddyfile și valideaz-o cu `caddy validate`.
Reîncarcă serviciul Caddy numai după validare. Caddy gestionează certificatul TLS;
porturile 80/443 trebuie să fie accesibile. Nu accepta un certificat invalid.

Verifică din afara serverului `https://DOMENIUL-REAL/api/health` și o cerere QA la
analyze-v3. Rutele Lab/sessions trebuie să răspundă 404. Abia apoi construiește:

```powershell
cd web
$env:VITE_SCORING_API_URL = 'https://DOMENIUL-REAL'
npm run build:public
```

Publică numai web/dist-public/ pe proiectul existent Netlify. Verifică în browser
rezultatul real, datele incomplete, indisponibilitatea serverului și exportul.
Buildul public ascunde Lab și Save to server, informează despre trimiterea sesiunii
și apelează numai analyze-v3. Local și collection își păstrează comportamentul.

Scorul cere protocol/input compatibile cu referința: full-v3 și mouse (include
touchpad). Touch/pen și datele incomplete nu primesc un scor inventat.
Nu există verdict sigur human/AI. Criterii susținute: prototip funcțional, UX și
prezentare printr-un rezultat real accesibil de la distanță.

Surse de găzduire consultate:
- https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/launchinginstance.htm
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- https://sslip.io/
- https://caddyserver.com/docs/automatic-https
