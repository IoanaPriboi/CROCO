# Mesaj pentru asistenta/agentul persoanei B

> **Start curent:** Citește mai întâi `README.md`, `AGENTS.md` și `docs/DEMO-18.md`. Interfața este integral în engleză. Demo-ul intermediar este la 18:00, 5 decembrie 2026, ora României; calendarul pe 15 ore de mai jos descrie dezvoltarea completă, nu termenul acestui checkpoint.

Lucrăm trei persoane în paralel la CROCO, cu termen de 15 ore. Citește specificația `docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md` și planul `docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md`. Rolul meu este B: capturare, probe și testarea agentului vizual.

Pornesc din commitul comun al lui A. Dețin exclusiv `web/src/capture/`, `web/src/probes/`, `web/src/gaze/`, `docs/agent-protocol.md` și `demo/agent/`. Nu modific App, contractele, package.json, lockfile, results sau backendul. Dacă am nevoie de o dependență, o cer lui A.

Implementează B1: recorder pe ceas comun, DrawingCanvas reutilizabil, export/import JSON conform contractului. Livrează primul canvas devreme, apoi B2: țintă 20 secunde cu salturi la 7 și 14, date sincronizate și gestionarea tentativelor invalidate. Nu inventa un format diferit de evenimente.

Prima încercare reală a agentului este înainte de ora 2, după integrarea canvasului. Participantul AI este într-o conversație separată, doar cu capturi de ecran/mouse/tastatură. Verificăm instrumentele, nu generăm date direct. B deține jurnalul provenienței; C deține împărțirea datasetului.

Nu începe camera înainte de MVP și date reale. B4 se face numai la ora 11 dacă nucleul este stabil și fără blocaje, în maximum 60 minute. Nu adăuga interpretarea emoțiilor. Livrează doar fișierele proprii, testele și exemplele exportate, apoi anunță A pentru integrare. Respectă AGENTS.md aplicabile.
