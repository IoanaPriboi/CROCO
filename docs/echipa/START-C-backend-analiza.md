# Mesaj pentru asistenta/agentul persoanei C

> **Start curent:** Citește mai întâi `README.md`, `AGENTS.md` și `docs/DEMO-18.md`. Interfața este integral în engleză. Demo-ul intermediar este la 18:00, 5 decembrie 2026, ora României; calendarul pe 15 ore de mai jos descrie dezvoltarea completă, nu termenul acestui checkpoint.

Lucrăm trei persoane în paralel la CROCO, cu termen de 15 ore. Citește specificația `docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md` și planul `docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md`. Rolul meu este C: backend și analiză.

Dețin exclusiv `api/`, `demo/datasets/` și `docs/backend-runbook.md`. Nu modific frontendul sau contractele A. Folosesc fixtureurile comune pentru lucru independent; A construiește panoul, B colectează datele și rulează agentul.

Încep cu C1: modelele Python compatibile cu Session, funcții pure pentru cei trei indicatori și teste numerice, apoi FastAPI health/analyze. Calculele au o singură implementare în Python. Rezultatul înainte de recalibrare are features reale și index/configVersion null; nu inventez probabilități.

După MVP adaug C2: SQLite, upload idempotent și laborator protejat cu token operator, fără conturi. A primește schema răspunsului și un exemplu exact. Nu accept eticheta om/agent din payloadul participantului drept adevăr de evaluare.

C3 implementează pondere=max(0,D−F)/3 și împărțirea reference/weighting/evaluation fără scurgere între persoane sau sesiuni. Nu renormalizez greutățile, nu ajustez pe evaluation și nu atribui ponderi privirii/textului/loading-ului. Lipsa datelor produce explicație, nu verdict sau procente inventate.

Fără streaming, WebSockets, agent API propriu sau infrastructură suplimentară. La fiecare livrare furnizez endpointuri, răspunsuri, comanda de pornire și rezultatul pytest. Respectă AGENTS.md aplicabile și nu modifica fișierele A/B.
