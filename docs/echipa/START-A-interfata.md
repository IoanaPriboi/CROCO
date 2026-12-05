# Mesaj pentru asistenta/agentul persoanei A

> **Start curent:** Citește mai întâi `README.md`, `AGENTS.md` și `docs/DEMO-18.md`. Interfața este integral în engleză. Demo-ul intermediar este la 18:00, 5 decembrie 2026, ora României; calendarul pe 15 ore de mai jos descrie dezvoltarea completă, nu termenul acestui checkpoint.

Lucrăm trei persoane în paralel la CROCO, cu termen de 15 ore. Citește `docs/superpowers/specs/2026-12-05-hackathon-mvp-paralel-design.md` și `docs/superpowers/plans/2026-12-05-hackathon-mvp-paralel.md`. Acestea înlocuiesc calendarul anterior. Rolul meu este A: interfață și integrare.

Începem cu V0/V1 fără cameră. Creează o singură bază React/TypeScript/Vite, contractele și fixtureurile comune. Nu crea aplicații separate pentru colege. Primele livrabile: început → ecran copac → rezultat vizual; apoi copac/punct/copac, suprapunere, import/export și comparație vizuală.

Dețin exclusiv App, contractele, screens, results, api client, styles și configurarea frontend. B deține capture/probes/gaze; C deține api/ Python. Nu implementa canvasul, recorderul, urmărirea punctului sau algoritmii backend în locul lor. Integrează exporturile și răspunsurile prevăzute de contract.

Pentru lucru independent folosește fixtureuri numai în modul dezvoltare, etichetate; server indisponibil înseamnă fără analiză numerică, nu scor fals. Fără cameră, sunet, noi dependențe sau efecte elaborate înainte de MVP. Eu integrez commiturile pe rând. Fiecare livrare include fișierele modificate, verificarea efectuată și dependențele rămase. Cere acordul echipei înainte de schimbarea contractului.

Prima sarcină este secțiunea „Primele 30 de minute”, apoi A1/A2. Respectă AGENTS.md aplicabile. Nu modifica fișierele B/C.
