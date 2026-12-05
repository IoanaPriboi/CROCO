# Protocolul rulărilor cu agent AI (B3)

Acest document descrie cum rulăm un agent AI ca participant în CROCO, ce înregistrăm despre rulare și când o rulare nu poate fi folosită. Scopul este o rulare auditabilă sau o limită documentată, nu un fișier care arată bine.

## Principii

- Agentul interacționează numai prin capturi de ecran și mouse/tastatură. Orice acces la DOM, accessibility tree, cod sursă, consolă, rețea, fișiere locale sau injectare de JavaScript face rularea neconformă.
- Și expunerea automată a acestor informații de către instrument contează. Dacă instrumentul trimite agentului accessibility tree sau DOM fără să fie cerut, rularea nu este visual-only, chiar dacă agentul nu le folosește.
- Nu generăm niciodată JSON de sesiune în locul unei rulări. Dacă agentul nu poate face drag sau urmărire continuă, documentăm limita și ne oprim.
- Sesiunea se exportă numai prin butonul vizibil din aplicație.
- Etichetele human/agent sunt proveniență declarată de operator, nu adevăr biometric. Nu pretindem detecție sigură a boților.

## Pregătire

1. Folosește o conversație nouă cu agentul, fără istoricul CROCO, fără acces la repository și fără aceste instrucțiuni de implementare.
2. Folosește un browser sau un profil dedicat. Nimeni nu folosește mouse-ul pe acel dispozitiv în timpul rulării.
3. Notează versiunea aplicației (commit), protocolId afișat, dimensiunea viewportului și DPR. Mouse se compară cu mouse, la aceleași dimensiuni ale suprafeței.
4. Verifică înainte de pornire ce instrumente are agentul. Dacă lista include citirea paginii, DOM, accessibility tree, consolă, rețea sau execuție de JavaScript, dezactivează-le. Dacă nu se pot dezactiva, rularea se marchează `auditedVisualOnly: false`.

## Rulare

- **normal**: promptul „Participant normal” din START-B, cu URL-ul înlocuit.
- **informat**: promptul „Informat” din START-B, într-un context nou, cu aceleași restricții. Agentul află ce măsurăm, dar nu primește informații ascunse.
- O rulare per conversație. Nu reutiliza contextul unei rulări pentru următoarea.
- Prima încercare istorică a fost desenul (draw-v1). După publicarea reviziei punctului, lotul nou folosește full-v3, cu reperul opțional de 30 de secunde la ambii copaci și traseu variabil al punctului. Agentul vede aceleași instrucțiuni; reperul nu oprește desenul. Nu combinați full-v1/full-v2/full-v3 la calibrare/evaluare. Vezi contracts/drawing-guide.md și contracts/random-tracking.md. Seed-ul, planul generatorului și exportul nu se dau participantului screen-only înainte sau în timpul rulării.

## Audit după rulare

Pentru fiecare rulare completează un manifest (vezi `demo/agent/manifest.example.json`) și verifică:

- Instrumentele folosite efectiv, din jurnalul instrumentului, nu doar cele cerute în prompt.
- Dacă vreun pas a folosit sau a primit DOM, accessibility tree, sursă, consolă, rețea sau injectare. Dacă da, `auditedVisualOnly: false` și motivul în `limitations`.
- Ce gesturi nu au fost posibile (de exemplu drag continuu, mișcare fără click) și cum s-a încheiat fiecare probă.
- Că fișierul exportat trece importul aplicației fără erori.

## Date și confidențialitate

- Sesiunile reale și manifestele lor stau în `demo/private/`, ignorat de Git. În repository rămâne doar exemplul sintetic.
- Fără chei API, tokenuri, nume de persoane sau capturi cu date personale în manifest sau în Git.
- Sesiunea și manifestul se predau lui C. C atribuie spliturile (reference, weighting, evaluation); B nu editează datasetul C.
- Oamenii reali parcurg probele în aplicație, iar aplicația colectează automat. Aceeași persoană nu intră în splituri diferite. Dacă nu sunt destui participanți, pilotul este descriptiv.

## Câmpurile manifestului

| Câmp | Conținut |
|---|---|
| `sessionId` | id-ul din fișierul exportat |
| `strategy` | `normal` sau `informed` |
| `model` | modelul agentului, așa cum îl raportează instrumentul |
| `tools` | instrumentele disponibile și cele folosite efectiv |
| `prompt` | textul exact trimis agentului |
| `timestamp` | începutul rulării, UTC ISO 8601 |
| `protocolId` | protocolul afișat de aplicație |
| `viewport` | lățime, înălțime, DPR |
| `seed` | challengeSeed din sesiune |
| `auditedVisualOnly` | `true` numai după auditul de mai sus; `false` sau `null` altfel |
| `limitations` | listă de limite observate, inclusiv probe imposibile |

## Ce spunem la prezentare

În 30 de secunde: înregistrăm puncte normalizate și timpi relativi pentru desen și pentru urmărirea punctului. Agentul rulează doar vizual, iar fiecare rulare are proveniență și audit. Dacă instrumentul nu poate face un gest, raportăm limita în loc să fabricăm date.
