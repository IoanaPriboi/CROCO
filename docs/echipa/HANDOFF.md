# Predare între roluri și pași de continuare

Fiecare persoană trebuie să știe ce a livrat și ce a fost verificat. Un task se bifează numai după verificare, în fișierul START propriu.

## Mesaj de predare - gata de copiat

```text
Rol / task: A0, B1, C1 etc.
Branch și commit/PR:
Fișiere schimbate (numai cele deținute):
Ce funcționează acum:
Criteriu de jurizare susținut și dovada concretă:
Verificarea textelor conform docs/STIL.md:
Exporturi / endpointuri disponibile:
Comenzi rulate și rezultatele efective:
Verificare manuală efectuată:
Ce poate integra cealaltă persoană:
Blocaje / limitări rămase:
Următorul task:
```

## Continuarea lucrului

```text
Continue the next uncompleted, unblocked task in my role's START file. First
check repository status and dependencies already delivered by the other roles.
Preserve uncommitted work. Follow contracts/README.md and contracts/types.ts;
also follow docs/CRITERII-DE-JURIZARE.md and docs/STIL.md.
do not independently change another role's files or duplicate its code.
Implement, run the prescribed checks, then provide the handoff above. If blocked,
report the exact missing export/commit and continue independent work in my scope.
```

## Reluarea lucrului după predare

```text
I am role [A/B/C] in CROCO. Read AGENTS.md, README.md, my START file in docs/echipa/
and the shared contracts, docs/CRITERII-DE-JURIZARE.md and docs/STIL.md.
Inspect the current branch/log/files before editing.
Last completed task: [ID]. Last verified commit: [SHA]. Current blocker: [none/details].
Continue the next task using the existing code; do not recreate the project,
switch roles or assume unchecked tasks are complete. Run checks and give a handoff.
```

## Cerere de modificare de contract / dependență

```text
Owner: A
Task blocked:
Current shared signature / field:
Exact proposed change or dependency:
Why the existing contract cannot cover it:
Affected B/C callers and fixture changes:
Work I can continue independently:
```

Trimiteți aceste mesaje între voi; nu trimiteți automat mesaje către colegi. A editează contractul numai după coordonare și publică o schimbare comună. Nu țineți contracte locale divergente.
