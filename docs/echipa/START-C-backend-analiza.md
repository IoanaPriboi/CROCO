# C - backend și analiză: pași și prompturi

**Responsabilă: Gabi.**

**Rol:** AI-ul tău construiește serverul, calculele și ponderile. Nu depinzi de ecranele A sau de date reale ca să începi: contractele și fixtureurile sunt deja în repo. Date reale sunt necesare ulterior pentru demonstrația experimentală.

**Branch:** `codex/backend`. **Ordine:** C0 -> C1 -> C2 -> C3 -> C4. Prima livrare: health + analyze pe exemple, fără scor inventat.

**Obligatoriu pentru fiecare task:** citește [criteriile de jurizare](../CRITERII-DE-JURIZARE.md) și [regulile de stil](../STIL.md). Acest START este lista ta de lucru; documentele comune stabilesc condițiile de livrare.

## Prompt de pornire - copiază în asistent

```text
You implement role C (backend/analysis) in CROCO. Read AGENTS.md,
contracts/README.md, contracts/types.ts, contracts/features.md,
contracts/examples/README.md and docs/echipa/START-C-backend-analiza.md.
Also read docs/CRITERII-DE-JURIZARE.md and docs/STIL.md. Apply all five judging
criteria. Keep API messages plain: no emoji, long dashes or decorative symbols.
Check git status, preserve existing work, use codex/backend. Implement C0 then
C1 immediately using the shared fixtures; do not wait for the UI or create one.
Write and verify code yourself. Modify only api/, demo/datasets/ and
docs/backend-runbook.md. Do not edit frontend files or the shared contract.
Use the exact Session/API fields. Numerical algorithms exist only in Python.
No human probability, fabricated data or missing-value-as-bot shortcuts.
Keep camera/text/loading weights zero. Run pytest and real endpoint checks.
At each delivery report task, commit, endpoints, checks and blockers.
```

## Fișierele tale și comenzile standard

Deții `api/`, `demo/datasets/`, `docs/backend-runbook.md`. Toate modelele/testele și dependențele Python sunt în api. B livrează date; tu verifici și atribui metadatele/spliturile. A afișează rezultate; tu calculezi.

După C0, comenzile trebuie să funcționeze din `api/`, într-un mediu Python activ:

```bash
python -m pip install -e ".[dev]"
python -m pytest -q
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Documentează crearea/activarea venv pentru Windows în backend-runbook; dacă activarea PowerShell este blocată, rulează executabilul `.venv/Scripts/python.exe` direct. Nu cere dezactivarea politicilor sistemului. Nu modifica dependențele frontend.

## C0 - modele și validarea comună

**Depinde de:** contractele existente. **Fișiere:** `api/pyproject.toml`, `api/app/__init__.py`, `api/app/models.py`, `api/app/validation.py`, `api/tests/test_models.py`, `docs/backend-runbook.md`.

- [x] Configurează proiect Python cu FastAPI/Pydantic, pytest/httpx în extra dev; stdlib sqlite3 pentru stocare ulterioară. Folosește o versiune Python suportată de dependențele instalate și documentează versiunea verificată.
- [x] Modelele Session, TrialEvent, FeatureValue, AnalysisResult și tipurile lab au exact câmpurile din types.ts. Interzice câmpuri extra, valori nefinite, coerciția string->număr și bool->număr. Respectă x/y, event data și limitele schemei.
- [x] În validation.py exportă `validate_session(value: dict) -> Session`. Verifică și protocol/lifecycle/timestamps/attempts, nu numai structura. Endpointurile vor folosi aceeași validare.
- [x] Încarcă fixtureurile prin Path relativ la repository, nu căi absolute de pe laptop. Testează toate sesiunile valide și toate negativele din invalid-cases.json, inclusiv complete fals, evenimente după trialEnd și timp inversat.
- [x] Rulează `python -m pytest tests/test_models.py -q`. Comunică A/B că modelele acceptă același format. Nu corecta unilateral fixtureurile ca să treacă testele: raportează conflictul către A.

**Gata când:** aceleași fișiere sunt acceptate/respinse ca în contract, fără frontend instalat.

## C1 - indicatorii și analyze

**Depinde de:** C0. **Fișiere:** `api/app/features.py`, `api/app/main.py`, `api/tests/test_features.py`, `api/tests/test_api.py`, runbook.

**Export:** `extract_features(session: Session) -> dict[str, FeatureValue]`. Endpointuri GET /api/health și POST /api/analyze.

- [x] Scrie testele numerice din contracts/features.md: viteză constantă->CV 0; mediane 1/2->2/3; ambele zero->null pentru diferență; pointer pe țintă->0; 49% coverage->null, 50%->valoare.
- [x] Implementează selecția ultimei tentative, resampling 50ms pe stroke și formula în unități de diagonală. Fără punți între strokes, peste cancel sau gaps >200ms. Minimum 10 viteze pentru fiecare copac.
- [x] Tracking folosește targetSample afișate, nu targetAt teoretic. Respectă pointer hold/cancel/contact, vechimea țintei <=100ms și coverage/duration din contract.
- [x] Verifică fixtureul session-complete față de analysis-unconfigured cu toleranță 1e-9; fixtureul incomplete are valori disponibile și motive null pentru cele lipsă. Testează ultima tentativă invalidă, geometrie incompatibilă și date insuficiente.
- [x] Health răspunde `{status:'ok'}`; analyze răspunde AnalysisResult fără persistență. Până la C3: configVersion/index null, flags toate null. Validare greșită->422, corp >5 MiB->413, fără traceback în răspuns.
- [x] Rulează pytest. Pornește serverul și verifică health=200, analyze pe fixture=200, payload invalid=422. Scrie în runbook comanda și exemplul de request; transmite A un răspuns real.

**Gata când:** A poate cere valori reale sau motive de indisponibilitate, fără conturi/bază de date.

```text
Continue with C1. Implement only the deterministic numerical rules from
contracts/features.md and health/analyze. Test exact fixtures plus boundary
cases. Until calibration exists return null index/config/flags. Run pytest
and real HTTP checks; provide A with an actual response and startup command.
```

## C2 - salvare și metadate operator

**Depinde de:** C1. **Fișiere:** `api/app/storage.py`, `api/app/session_routes.py`, `api/app/lab_routes.py`, `api/app/auth.py`, `api/app/main.py`, `api/tests/test_storage.py`, `api/tests/test_lab_auth.py`, `api/.env.example`, runbook.

- [x] SQLite cu cale din `CROCO_DB_PATH`, default `api/data/croco.sqlite3` rezolvat relativ la proiect (nu cwd accidental). Director ignorat de Git. Conexiunile/tranzacțiile se închid corect; testele folosesc tmp_path, nu datele reale.
- [x] PUT /api/sessions/{id} validează Session, egalitatea URL/body id și JSON canonic. Același payload repetat->200 `{id,saved:true}`; același id cu alt payload->409; mismatch URL/body->422. Nicio etichetă din participant nu intră în metadatele lab.
- [x] Implementează GET /api/lab/sessions și PATCH /api/lab/sessions/{id} cu tipurile exacte. Uploadurile noi au metadata=null. PATCH cere toate câmpurile LabMetadata; agent necesită auditedVisualOnly=true, human folosește null.
- [x] Lab cere Bearer token din CROCO_OPERATOR_TOKEN: token absent în configurare->503, header lipsă/greșit->401. Nu hardcoda token și nu îl trimite către frontend. `.env.example` conține placeholder, nu o cheie reală; documentează cum se setează environment-ul procesului.
- [x] Verifică spliturile și grupurile înainte de PATCH: aceeași persoană umană nu apare în splituri diferite, agent nu intră în reference. Nu modifica metadate deja folosite de o configurație. Returnează erori stabile conform contractului.
- [x] Teste: duplicate/id conflict, restart cu persistență, metadata participant respinsă, auth 401/503, PATCH valid/invalid. Rulează pytest și verifică manual cu A upload -> server restart -> listare autorizată.

**Gata când:** datele persistă fără duplicate și numai operatorul le poate eticheta.

```text
Implement C2: SQLite persistence, idempotent upload and authenticated lab
metadata. Use the fixed error/response contracts. Test retry, restart, ID
conflicts, label injection and authorization. Never commit tokens or live data.
```

## C3 - reguli, ponderi adaptive și evaluare

**Depinde de:** C2. Poți testa pe date sintetice de unit-test, dar demonstrația experimentală cere date reale din B3 și oameni.

**Fișiere:** `api/app/calibration.py`, `api/app/lab_routes.py`, storage/models/main, `api/tests/test_calibration.py`, `api/tests/test_lab_evaluation.py`, `demo/datasets/manifest.example.json`, runbook. Date reale în demo/private.

**Exporturi:** fit_rules, fit_weights, assess - semnăturile exacte sunt în contracts/features.md. POST /api/lab/recalibrate și /api/lab/evaluate sunt în contracts/README.md.

- [x] Scrie testele D/F/ponderi din contract, inclusiv adapted D=media celor două rate, limite incluse în interval, grup absent, toate ponderile zero. Fără renormalizare și fără verdict automat.
- [x] fit_rules fixează intervalele min/max din reference uman; fit_weights folosește numai weighting, cu pragurile minime documentate. assess primește Session și config, calculează features și nu consumă label human/agent.
- [x] Verifică protocol/inputMode/geometrie, finalizare, validitatea tuturor indicatorilor, auditul agentului, duplicatele și separarea oamenilor între splituri. Fixtureurile synthetic nu intră în endpointurile de calibrare/evaluare reală; datele sintetice de test rămân teste.
- [x] Salvează WeightConfig imuabil cu versiune unică, source IDs, counts și weights. Activează cel mai recent config numai pentru cohorta compatibilă a /analyze. Config incompatibil/date lipsă->index null, nu bot. Baseline/adapted pentru comparație păstrează aceleași reguli și aceiași oameni/normal, adăugând informed.
- [x] Evaluate citește exact configVersion solicitat, numai sesiuni split=evaluation; nu refă regulile. Respinge reutilizarea reference/weighting și dataset insuficient. Returnează EvaluationResponse, fără a adăuga configurația evaluată la datele de fitting.
- [x] Testează persistența versiunilor, baseline/adapted pe aceeași evaluare, niciun tuning pe held-out și blocarea mutării unor metadate deja utilizate. Rulează pytest; predă A un config/răspuns real și exemplele de erori.

**Gata când:** mecanismul este reproductibil și spune clar când datele sunt insuficiente. Cu doar trei persoane totale nu pretinde o validare independentă reference/weighting/evaluation cu câte două persoane.

```text
Implement C3 exactly from contracts/features.md. Separate reference, weighting
and evaluation; preserve human groups and config versions. Test the numerical
weights and leakage rejection. No probabilities or fabricated demo cohorts.
Provide A real API responses and a clear insufficient-data path.
```

## C4 - verificarea datelor și predarea finală

- [x] Verifică manifestele primite de la B: protocol stabil, input/geometrie comparabile, instrumente vizuale auditate. Înregistrează limitările; rulările V0/V1 nu devin full-v1 prin editarea etichetei.
- [x] Țintă de colectare: 6-9 persoane distincte împărțite între cele trei splituri; minimum două rulări pentru fiecare strategie necesară în weighting și două noi în evaluation. Dacă lipsesc, păstrează comparația descriptivă și mesajul „insufficient data”.
- [x] Configurațiile și evaluarea se îngheață înainte de prezentare. Nu ajusta după ce vezi evaluation. Ajută A să explice counts/weights fără procent de umanitate.
- [x] Rulează toate testele, restart/persistență și un request real din frontend. Pregătește backup local al SQLite/exporturilor; fără upload Git al datelor personale. Documentează exact ce funcționează.

La fiecare livrare folosește [HANDOFF](HANDOFF.md). Camera nu este responsabilitatea C și nu blochează serverul.

## Verificarea ta pentru jurizare și stil

- [x] Calitate: testele numerice, validarea și persistența trec; nicio valoare lipsă nu este inventată.
- [x] Relevanță și UX: API-ul explică de ce un rezultat este indisponibil; nu tratează lipsa camerei sau o dizabilitate drept bot.
- [x] Originalitate: ponderile și versiunile sunt reproductibile; comparația înainte/după nu amestecă spliturile.
- [ ] Impact și prezentare: poți explica extinderea cu alte probe, datele folosite și limitele, fără a promite un sistem de securitate validat.
- [x] `message`, erorile și descrierile respectă STIL.md; codurile stabile și structura contractului nu se schimbă pentru stil. Handoff-ul include criteriul și dovada.
