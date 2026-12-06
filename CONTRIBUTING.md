# Lucru în paralel

Repository privat: https://github.com/IoanaPriboi/CROCO. Colegele au nevoie de acces acordat de proprietara repository-ului înainte de clone/push.

Fiecare lucrează pe laptopul propriu, într-un singur clone. Pentru un clone nou:

```bash
git clone https://github.com/IoanaPriboi/CROCO.git
cd CROCO
git switch -c frontend
```

Ramurile sunt `frontend` pentru A, `capture` pentru B și `backend` pentru C. Dacă ramura există deja pe server, folosește `git switch --track origin/NUMELE_BRANCHULUI`, nu crea un branch duplicat.

## Actualizarea numelor ramurilor

Ramurile au fost redenumite pe 6 decembrie 2026. Documentele de predare folosesc acum numele actuale; identificatorii commiturilor istorice rămân neschimbați.

Ana și Gabi rulează comenzile de mai jos din clone-ul propriu, fiind deja pe ramura rolului lor. Pentru Gabi, înlocuiți `capture` cu `backend`. Dacă ramura locală are deja numele nou, omiteți `git branch -m`.

```bash
git fetch origin --prune
git branch -m capture
git branch --set-upstream-to=origin/capture capture
```

Aceste comenzi redenumesc ramura locală și actualizează legătura cu serverul; păstrează commiturile și modificările locale. Sincronizați ulterior cu `main` după salvarea lucrului, conform pașilor de mai jos.

## Ordinea de start

1. Stabiliți A/B/C și laptopul demo. Citiți propriul START și AGENTS.md.
2. Contractele comune sunt deja în `contracts/`. A construiește scaffoldul și reexportul de tipuri (A0), verifică buildul și le integrează pe main. Între timp B poate scrie logica independentă B0, iar C poate implementa C0/C1 pe fixtureurile publicate.
3. B și C își salvează modificările prin commit; apoi `git fetch origin` și `git merge origin/main` pe branchul propriu. Astfel primesc baza comună fără a recrea proiectul.
4. Fiecare face commit numai cu fișierele sale și publică branchul prin `git push -u origin NUMELE_BRANCHULUI`.
5. Deschideți PR către main, precizând ce funcționează și ce verificări au fost rulate. A verifică și integrează pe rând. Nu faceți force push.

După integrare, sincronizați cu main înaintea următoarei sarcini. Conflictele în contracte se rezolvă împreună cu A; nu selectați automat „accept all”. Evitați `git add .`; adăugați explicit fișierele rolului vostru, astfel încât exporturile personale și secretele să nu ajungă în commit.

**Comenzi de sincronizare pe branchul propriu, după salvarea lucrului prin commit:**

```bash
git fetch origin
git merge origin/main
```

Nu rulați trei roluri în același folder Git. Fiecare responsabilă urmează START-ul rolului și lucrează într-un clone separat. La predare folosiți [HANDOFF](docs/echipa/HANDOFF.md); un task „scris” fără verificarea cerută nu este „gata”.

## Ce nu punem în Git

Tokenuri, fișiere .env reale, video, baze de date, înregistrări personale, instalări node_modules/venv, rezultate locale și documente vechi. Fixtureurile sintetice pot fi versionate numai etichetate explicit. Datele reale pentru comparație se păstrează local în `demo/private/`; în repo se pun protocolul și exemplele anonimizate aprobate de participanți.
